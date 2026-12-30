import { NextRequest, NextResponse } from "next/server";
import { getDb, hashPassword, logAuditEvent, verifyPassword } from "@/lib/db";
import { getSessionFromRequest, isTrustedMutationRequest, toPublicUser } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "لطفاً ابتدا وارد سامانه شوید." },
      { status: 401 }
    );
  }
  if (!isTrustedMutationRequest(req, session.viaCookie)) {
    return NextResponse.json(
      { success: false, error: "درخواست نامعتبر است." },
      { status: 403 }
    );
  }

  if (session.userRow.can_change_password !== 1) {
    return NextResponse.json(
      { success: false, error: "امکان تغییر رمز عبور برای کارشناسان عمومی پشتیبانی تعریف نشده است." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!verifyPassword(currentPassword, session.userRow.password_hash)) {
    return NextResponse.json(
      { success: false, error: "رمز عبور فعلی وارد شده نادرست است." },
      { status: 400 }
    );
  }
  if (newPassword.length < 4) {
    return NextResponse.json(
      { success: false, error: "رمز عبور جدید باید حداقل ۴ کاراکتر باشد." },
      { status: 400 }
    );
  }
  if (newPassword === currentPassword) {
    return NextResponse.json(
      { success: false, error: "رمز عبور جدید نمی‌تواند مشابه رمز عبور فعلی باشد." },
      { status: 400 }
    );
  }

  const db = getDb();
  const changedDate = new Date().toLocaleDateString("fa-IR");
  db.prepare(
    `UPDATE users
     SET password_hash = ?, last_password_change = ?, must_change_password = 0, updated_at = datetime('now')
     WHERE id = ?`
  ).run(hashPassword(newPassword), changedDate, session.userRow.id);

  logAuditEvent({
    actorUsername: session.user.username,
    actorRole: session.user.role,
    action: "CHANGE_PASSWORD",
    entityType: "users",
    entityId: String(session.userRow.id),
    details: "Password updated successfully",
  });

  const updatedUser = toPublicUser({
    ...session.userRow,
    last_password_change: changedDate,
    must_change_password: 0,
  });

  return NextResponse.json({ success: true, user: updatedUser });
}
