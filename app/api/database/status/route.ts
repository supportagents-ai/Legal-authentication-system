import { NextRequest, NextResponse } from "next/server";
import { getDb, getDbStats } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "دسترسی غیرمجاز. لطفاً وارد شوید." },
      { status: 401 }
    );
  }
  if (session.user.role === "support") {
    return NextResponse.json(
      { success: false, error: "دسترسی به این بخش محدود به کارشناسان حقوقی و مدیریت است." },
      { status: 403 }
    );
  }

  const stats = getDbStats();
  const db = getDb();
  const recentAudit = db
    .prepare(
      `SELECT id, actor_username, actor_role, action, entity_type, entity_id, details, created_at
       FROM audit_logs
       ORDER BY id DESC
       LIMIT 20`
    )
    .all();

  return NextResponse.json(
    { success: true, ...stats, recentAudit },
    { headers: { "Cache-Control": "no-store" } }
  );
}
