import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { getDb, normalizeLoginKey } from "./db";
import type { RoleType } from "./defaultUsers";

export const SESSION_COOKIE_NAME = "wallex_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface UserRow {
  id: number;
  username: string;
  username_normalized: string;
  display_username: string;
  password_hash: string;
  full_name: string;
  role: RoleType;
  title: string;
  avatar_initial: string;
  can_change_password: number;
  must_change_password: number;
  last_password_change: string | null;
}

export interface PublicAuthUser {
  username: string;
  displayUsername: string;
  fullName: string;
  role: RoleType;
  title: string;
  avatarInitial: string;
  canChangePassword: boolean;
  mustChangePassword: boolean;
  lastPasswordChange?: string;
}

export function toPublicUser(row: UserRow): PublicAuthUser {
  return {
    username: row.username,
    displayUsername: row.display_username,
    fullName: row.full_name,
    role: row.role,
    title: row.title,
    avatarInitial: row.avatar_initial,
    canChangePassword: row.can_change_password === 1,
    mustChangePassword: row.must_change_password === 1,
    lastPasswordChange: row.last_password_change || undefined,
  };
}

export function findUserByLogin(usernameInput: string): UserRow | undefined {
  const clean = normalizeLoginKey(usernameInput);
  if (!clean) return undefined;
  const db = getDb();

  const direct = db
    .prepare("SELECT * FROM users WHERE username_normalized = ? LIMIT 1")
    .get(clean) as unknown as UserRow | undefined;
  if (direct) return direct;

  return db
    .prepare(
      `SELECT u.* FROM users u
       INNER JOIN user_aliases a ON a.user_id = u.id
       WHERE a.alias_normalized = ?
       LIMIT 1`
    )
    .get(clean) as unknown as UserRow | undefined;
}

function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createSession(userId: number): { token: string; maxAge: number } {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES (?, ?, datetime('now', '+' || ? || ' seconds'))`
  ).run(tokenHash, userId, SESSION_TTL_SECONDS);
  return { token, maxAge: SESSION_TTL_SECONDS };
}

export function deleteSession(rawToken: string) {
  if (!rawToken) return;
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashSessionToken(rawToken));
}

export function getTokenFromRequest(req: NextRequest): { token: string; viaCookie: boolean } | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return null;
}

export function getSessionFromRequest(
  req: NextRequest
): { userRow: UserRow; user: PublicAuthUser; token: string; viaCookie: boolean } | null {
  const extracted = getTokenFromRequest(req);
  if (!extracted) return null;

  const db = getDb();
  const tokenHash = hashSessionToken(extracted.token);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')
       LIMIT 1`
    )
    .get(tokenHash) as unknown as UserRow | undefined;

  if (!row) return null;
  return { userRow: row, user: toPublicUser(row), token: extracted.token, viaCookie: extracted.viaCookie };
}

export function isTrustedMutationRequest(req: NextRequest, viaCookie: boolean): boolean {
  // Bearer-authenticated API requests are not vulnerable to ambient cookie CSRF
  if (!viaCookie) return true;
  if (req.headers.get("x-requested-with") === "wallex-legal") return true;

  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = (
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      ""
    )
      .split(",")[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

export function buildSessionCookieHeader(
  req: NextRequest,
  token: string,
  maxAgeSeconds: number
): string {
  const proto = (
    req.headers.get("x-forwarded-proto") ||
    req.nextUrl.protocol.replace(":", "") ||
    "http"
  )
    .split(",")[0]
    .trim()
    .toLowerCase();
  const isHttps = proto === "https";

  if (isHttps) {
    return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax`;
}
