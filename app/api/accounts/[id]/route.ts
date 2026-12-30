import { NextRequest, NextResponse } from "next/server";
import { deleteLegalAccount } from "@/lib/dbAccounts";
import { getSessionFromRequest, isTrustedMutationRequest } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
      { success: false, error: "کارشناس پشتیبانی مجوز حذف پرونده را ندارد." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const deleted = deleteLegalAccount(id, {
    username: session.user.username,
    role: session.user.role,
  });

  if (!deleted) {
    return NextResponse.json(
      { success: false, error: "پرونده مورد نظر یافت نشد." },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true });
}
