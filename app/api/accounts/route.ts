import { NextRequest, NextResponse } from "next/server";
import {
  getAllLegalAccounts,
  replaceAllLegalAccounts,
  upsertLegalAccount,
} from "@/lib/dbAccounts";
import { getSessionFromRequest, isTrustedMutationRequest } from "@/lib/serverAuth";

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

  try {
    const includeDocumentData = session.user.role !== "support";
    const accounts = getAllLegalAccounts({ includeDocumentData });
    return NextResponse.json(
      { success: true, accounts },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/accounts error:", err);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت اطلاعات پرونده‌ها از دیتابیس." },
      { status: 500 }
    );
  }
}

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
      { success: false, error: "کارشناس پشتیبانی مجوز ویرایش پرونده‌ها را ندارد." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const saved = upsertLegalAccount(body?.account ?? body, {
      username: session.user.username,
      role: session.user.role,
    });
    if (!saved) {
      return NextResponse.json(
        { success: false, error: "اطلاعات پرونده معتبر نیست." },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: true, account: saved }, { status: 201 });
  } catch (err) {
    console.error("POST /api/accounts error:", err);
    return NextResponse.json(
      { success: false, error: "خطا در ثبت پرونده در دیتابیس." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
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
      { success: false, error: "کارشناس پشتیبانی مجوز ویرایش پرونده‌ها را ندارد." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!Array.isArray(body?.accounts)) {
      return NextResponse.json(
        { success: false, error: "لیست پرونده‌ها معتبر نیست." },
        { status: 400 }
      );
    }

    const updated = replaceAllLegalAccounts(body.accounts, {
      username: session.user.username,
      role: session.user.role,
    });
    return NextResponse.json({ success: true, accounts: updated });
  } catch (err) {
    console.error("PUT /api/accounts error:", err);
    return NextResponse.json(
      { success: false, error: "خطا در ذخیره‌سازی تغییرات در دیتابیس." },
      { status: 500 }
    );
  }
}
