import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SEED_USERS } from "./defaultUsers";

const globalForDb = globalThis as typeof globalThis & {
  __wallexSqliteDb?: DatabaseSync;
  __wallexSqlitePath?: string;
};

export function normalizeLoginKey(str?: string | null): string {
  return (str || "").trim().toLowerCase().replace(/\s+/g, "");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function getDatabasePath(): string {
  const baseDir = path.resolve(process.cwd(), "data");
  const customFile = process.env.SQLITE_DB_FILENAME?.trim();
  const safeName =
    customFile && /^[a-zA-Z0-9._-]+\.(?:sqlite|db)$/.test(customFile)
      ? customFile
      : "wallex_legal.sqlite";
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error("Invalid database path");
  }
  return resolved;
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      username_normalized TEXT NOT NULL UNIQUE,
      display_username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('specialist', 'management', 'support')),
      title TEXT NOT NULL,
      avatar_initial TEXT NOT NULL,
      can_change_password INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      last_password_change TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_aliases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      alias TEXT NOT NULL UNIQUE,
      alias_normalized TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS legal_accounts (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL DEFAULT '',
      expert TEXT NOT NULL DEFAULT '',
      last_status TEXT NOT NULL DEFAULT '',
      last_updated_by TEXT NOT NULL DEFAULT '',
      last_updated_at TEXT NOT NULL DEFAULT '',
      phase TEXT NOT NULL CHECK (phase IN ('initial', 'processing', 'approved')) DEFAULT 'initial',
      profile_url TEXT NOT NULL DEFAULT '',
      admin_name TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      signers TEXT NOT NULL DEFAULT '',
      signers_rules TEXT NOT NULL DEFAULT '',
      rejection_reason TEXT NOT NULL DEFAULT '',
      rejection_updated_at TEXT NOT NULL DEFAULT '',
      prowal TEXT NOT NULL DEFAULT '',
      expert_signature_email_sent_date TEXT NOT NULL DEFAULT '',
      user_signed_email_received_date TEXT NOT NULL DEFAULT '',
      wallex_signed_contract_sent_date TEXT NOT NULL DEFAULT '',
      national_id TEXT NOT NULL DEFAULT '',
      registration_number TEXT NOT NULL DEFAULT '',
      registration_date TEXT NOT NULL DEFAULT '',
      company_type TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      company_phone TEXT NOT NULL DEFAULT '',
      company_address TEXT NOT NULL DEFAULT '',
      iban TEXT NOT NULL DEFAULT '',
      account_number TEXT NOT NULL DEFAULT '',
      bank_name TEXT NOT NULL DEFAULT '',
      economic_code TEXT NOT NULL DEFAULT '',
      newspaper_number TEXT NOT NULL DEFAULT '',
      gazette_verified INTEGER NOT NULL DEFAULT 0,
      subscription_type TEXT NOT NULL CHECK (subscription_type IN ('vip', 'standard')) DEFAULT 'standard',
      form_completion_percentage INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS account_signatories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id TEXT NOT NULL REFERENCES legal_accounts(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      national_id TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS call_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id TEXT NOT NULL REFERENCES legal_accounts(id) ON DELETE CASCADE,
      call_date TEXT NOT NULL DEFAULT '',
      expert TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT '',
      result TEXT NOT NULL DEFAULT '',
      recall_interval TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS account_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id TEXT NOT NULL REFERENCES legal_accounts(id) ON DELETE CASCADE,
      doc_kind TEXT NOT NULL CHECK (doc_kind IN ('changes_gazette', 'intro_letter')),
      name TEXT NOT NULL,
      size TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT '',
      data_url TEXT,
      upload_date TEXT NOT NULL DEFAULT '',
      UNIQUE(account_id, doc_kind)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_username TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_user_aliases_user_id ON user_aliases(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_legal_accounts_national_id ON legal_accounts(national_id);
    CREATE INDEX IF NOT EXISTS idx_legal_accounts_company_name ON legal_accounts(company_name);
    CREATE INDEX IF NOT EXISTS idx_legal_accounts_phase ON legal_accounts(phase);
    CREATE INDEX IF NOT EXISTS idx_legal_accounts_expert ON legal_accounts(expert);
    CREATE INDEX IF NOT EXISTS idx_signatories_account_id ON account_signatories(account_id);
    CREATE INDEX IF NOT EXISTS idx_call_logs_account_id ON call_logs(account_id);
    CREATE INDEX IF NOT EXISTS idx_documents_account_id ON account_documents(account_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
  `);
}

function seedUsers(db: DatabaseSync) {
  const initialPassword = process.env.INITIAL_STAFF_PASSWORD || "wallex";

  const findUserStmt = db.prepare(
    "SELECT id FROM users WHERE username_normalized = ?"
  );
  const insertUserStmt = db.prepare(`
    INSERT INTO users (
      username, username_normalized, display_username, password_hash,
      full_name, role, title, avatar_initial, can_change_password, must_change_password
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateUserMetaStmt = db.prepare(`
    UPDATE users SET
      username = ?,
      display_username = ?,
      full_name = ?,
      role = ?,
      title = ?,
      avatar_initial = ?,
      can_change_password = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `);
  const upsertAliasStmt = db.prepare(`
    INSERT OR IGNORE INTO user_aliases (user_id, alias, alias_normalized)
    VALUES (?, ?, ?)
  `);

  db.exec("BEGIN");
  try {
    for (const u of SEED_USERS) {
      const normalized = normalizeLoginKey(u.username);
      const existing = findUserStmt.get(normalized) as { id: number } | undefined;

      let userId: number;
      if (!existing) {
        const res = insertUserStmt.run(
          u.username,
          normalized,
          u.displayUsername,
          hashPassword(initialPassword),
          u.fullName,
          u.role,
          u.title,
          u.avatarInitial,
          u.canChangePassword ? 1 : 0,
          u.mustChangePassword ? 1 : 0
        );
        userId = Number(res.lastInsertRowid);
      } else {
        userId = existing.id;
        // Keep canonical metadata/role in sync while preserving user-changed password_hash
        updateUserMetaStmt.run(
          u.username,
          u.displayUsername,
          u.fullName,
          u.role,
          u.title,
          u.avatarInitial,
          u.canChangePassword ? 1 : 0,
          userId
        );
      }

      const aliasCandidates = new Set<string>([
        u.username,
        u.displayUsername,
        ...u.aliases,
      ]);
      for (const alias of aliasCandidates) {
        const aliasNorm = normalizeLoginKey(alias);
        if (!aliasNorm) continue;
        upsertAliasStmt.run(userId, alias, aliasNorm);
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getDb(): DatabaseSync {
  const dbPath = getDatabasePath();
  if (globalForDb.__wallexSqliteDb && globalForDb.__wallexSqlitePath === dbPath) {
    return globalForDb.__wallexSqliteDb;
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  initializeSchema(db);
  seedUsers(db);

  // Purge expired sessions on startup
  db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();

  globalForDb.__wallexSqliteDb = db;
  globalForDb.__wallexSqlitePath = dbPath;
  return db;
}

export function logAuditEvent(params: {
  actorUsername?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
}) {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (actor_username, actor_role, action, entity_type, entity_id, details)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      params.actorUsername ?? null,
      params.actorRole ?? null,
      params.action,
      params.entityType,
      params.entityId ?? null,
      params.details ?? null
    );
  } catch {
    // Audit logging should not abort primary operations
  }
}

export function getDbStats() {
  const db = getDb();
  const dbPath = getDatabasePath();
  let fileSizeBytes = 0;
  try {
    fileSizeBytes = fs.statSync(dbPath).size;
  } catch {
    fileSizeBytes = 0;
  }

  const count = (table: string): number => {
    const allowed = new Set([
      "users",
      "user_aliases",
      "sessions",
      "legal_accounts",
      "account_signatories",
      "call_logs",
      "account_documents",
      "audit_logs",
    ]);
    if (!allowed.has(table)) return 0;
    const row = db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as { c: number };
    return row?.c ?? 0;
  };

  return {
    engine: "SQLite (node:sqlite)",
    file: path.basename(dbPath),
    fileSizeBytes,
    tables: {
      users: count("users"),
      user_aliases: count("user_aliases"),
      sessions: count("sessions"),
      legal_accounts: count("legal_accounts"),
      account_signatories: count("account_signatories"),
      call_logs: count("call_logs"),
      account_documents: count("account_documents"),
      audit_logs: count("audit_logs"),
    },
  };
}
