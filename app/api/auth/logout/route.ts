import { NextRequest, NextResponse } from "next/server";
import { logAuditEvent } from "@/lib/db";
import {
  buildSessionCookieHeader,
  deleteSession,
  getSessionFromRequest,
  isTrustedMutationRequest,
} from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (session && !isTrustedMutationRequest(req, session.viaCookie)) {
    return NextResponse.json({ success: false, error: "درخواست نامعتبر است." }, { status: 403 });
  }

  if (session) {
    deleteSession(session.token);
    logAuditEvent({
      actorUsername: session.user.username,
      actorRole: session.user.role,
      action: "LOGOUT",
      entityType: "sessions",
      entityId: String(session.userRow.id),
      details: "User logged out",
    });
  }

  const res = NextResponse.json({ success: true });
  res.headers.set("Set-Cookie", buildSessionCookieHeader(req, "", 0));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
