import { NextRequest, NextResponse } from "next/server";
import { logAuditEvent, verifyPassword } from "@/lib/db";
import {
  buildSessionCookieHeader,
  createSession,
  findUserByLogin,
  toPublicUser,
} from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username.trim()) {
      return NextResponse.json(
        { success: false, error: "لطفاً نام کاربری را وارد نمایید." },
        { status: 400 }
      );
    }
    if (!password) {
      return NextResponse.json(
        { success: false, error: "لطفاً رمز عبور را وارد نمایید." },
        { status: 400 }
      );
    }

    const userRow = findUserByLogin(username);
    if (!userRow) {
      return NextResponse.json(
        { success: false, error: "نام کاربری وارد شده در سامانه وجود ندارد." },
        { status: 401 }
      );
    }

    if (!verifyPassword(password, userRow.password_hash)) {
      logAuditEvent({
        actorUsername: userRow.username,
        actorRole: userRow.role,
        action: "LOGIN_FAILED",
        entityType: "users",
        entityId: String(userRow.id),
        details: "Invalid password attempt",
      });
      return NextResponse.json(
        { success: false, error: "رمز عبور وارد شده نادرست است." },
        { status: 401 }
      );
    }

    const { token, maxAge } = createSession(userRow.id);
    const user = toPublicUser(userRow);

    logAuditEvent({
      actorUsername: user.username,
      actorRole: user.role,
      action: "LOGIN_SUCCESS",
      entityType: "sessions",
      entityId: String(userRow.id),
      details: `Authenticated as ${user.role}`,
    });

    const res = NextResponse.json({ success: true, user, token });
    res.headers.set("Set-Cookie", buildSessionCookieHeader(req, token, maxAge));
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (err) {
    console.error("Login API error:", err);
    return NextResponse.json(
      { success: false, error: "خطایی در فرآیند ورود رخ داد. لطفاً مجدداً تلاش کنید." },
      { status: 500 }
    );
  }
}
