import { NextRequest, NextResponse } from "next/server";
import { mergeLegacyAccounts } from "@/lib/dbAccounts";
import { getSessionFromRequest, isTrustedMutationRequest } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "دسترسی غیرمجاز. لطفاً وارد شوید." },
      { status: 401 }
    );
  }
  if (!isTrustedMutationRequest(req, session.viaCookie)) {
    return NextResponse.json(
      { success: false, error: "درخواست نامعتبر است." },
      { status: 403 }
    );
  }
  if (session.user.role === "support") {
    return NextResponse.json(
      { success: false, error: "کارشناس پشتیبانی مجوز انتقال داده را ندارد." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!Array.isArray(body?.accounts)) {
      return NextResponse.json(
        { success: false, error: "داده‌های انتقالی معتبر نیستند." },
        { status: 400 }
      );
    }

    const result = mergeLegacyAccounts(body.accounts, {
      username: session.user.username,
      role: session.user.role,
    });

    return NextResponse.json(
      { success: true, ...result },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("POST /api/accounts/migrate error:", err);
    return NextResponse.json(
      { success: false, error: "خطا در انتقال اطلاعات به دیتابیس SQLite." },
      { status: 500 }
    );
  }
}
