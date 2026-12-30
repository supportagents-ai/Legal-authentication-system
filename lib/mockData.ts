import { normalizePersianSearchText } from "./utils";

export interface CallLog {
  date: string; // تاریخ تماس خروجی
  expert: string; // نام کارشناس تماس خروجی
  status: string; // وضعیت تماس (کاربر پاسخگو بود، عدم پاسخگویی و...)
  result: string; // نتیجه تماس
  recallInterval?: string; // اعلام بازه زمانی برای تماس مجدد
}

export type StatusPhase = 'initial' | 'processing' | 'approved';

export interface SignatoryMember {
  id: string;
  fullName: string; // نام و نام خانوادگی
  nationalId: string; // کد ملی ۱۰ رقمی
  role: string; // سمت (مدیرعامل، رئیس هیئت مدیره و...)
}

export interface LegalAccount {
  id: string; // شناسه یکتا یا کد کاربر از URL
  date: string; // تاریخ ثبت نام در والکس
  expert: string; // کارشناس پرونده
  lastStatus: string; // آخرین وضعیت
  lastUpdatedBy?: string; // آخرین کارشناس ثبت‌کننده یا ویرایش‌کننده
  lastUpdatedAt?: string; // تاریخ آخرین به‌روزرسانی
  phase: StatusPhase; // فاز رنگی محصول (سفید: اطلاعات اولیه، آبی: نزدیک تایید، سبز: تایید نهایی)
  profileUrl: string; // لینک پروفایل ادمین
  adminName: string; // نام ادمین
  companyName: string; // نام شرکت
  signers: string; // نام صاحبین امضا
  signatories?: SignatoryMember[]; // لیست صاحبان امضا به همراه کدملی و سمت
  signersRules?: string; // نحوه حق امضای تعهدآور شرکت
  rejectionReason: string; // دلیل عدم تایید یا توضیحات تکمیلی
  rejectionUpdatedAt?: string; // تاریخ و ساعت ثبت عدم تایید مدارک (مثال: 1405/03/04 - 14:30)
  prowal: string; // پرووال (شناسه تیکت یا بیزاجی)
  expertSignatureEmailSentDate: string; // تاریخ ارسال ایمیل جهت امضا قرارداد توسط کارشناس
  userSignedEmailReceivedDate: string; // تاریخ دریافت ایمیل امضا شده از طرف کاربر
  wallexSignedContractSentDate: string; // تاریخ ارسال نسخه قرارداد امضا شده (والکس) برای کاربر
  callLogs: CallLog[]; // لیست تماس‌های خروجی پیگیری
  // فیلدهای تکمیلی فرم احراز هویت حقوقی
  nationalId?: string; // شناسه ملی ۱۱ رقمی شرکت
  registrationNumber?: string; // شماره ثبت شرکت
  registrationDate?: string; // تاریخ ثبت شرکت
  companyType?: string; // نوع شرکت: سهامی خاص، با مسئولیت محدود، سهامی عام، دانش‌بنیان، تعاونی، سایر
  postalCode?: string; // کد پستی ۱۰ رقمی
  companyPhone?: string; // شماره تماس ثابت شرکت
  companyAddress?: string; // آدرس رسمی ثبت شده در روزنامه رسمی
  iban?: string; // شماره شبای حساب حقوقی بانکی
  accountNumber?: string; // شماره حساب بانکی شرکت
  bankName?: string; // نام بانک عامل
  economicCode?: string; // کد اقتصادی
  newspaperNumber?: string; // شماره و تاریخ آخرین روزنامه رسمی
  gazetteVerified?: boolean; // استعلام روزنامه رسمی تایید شده
  subscriptionType?: 'vip' | 'standard'; // نوع اشتراک حقوقی: ویژه VIP یا عادی استاندارد
  formCompletionPercentage?: number; // درصد تکمیل فرم حقوقی
  // مدارک بارگذاری شده توسط کاربر (آگهی آخرین تغییرات و معرفی‌نامه)
  changesGazetteFile?: UploadedDocument | null;
  introLetterFile?: UploadedDocument | null;
}

export interface UploadedDocument {
  name: string;
  size: string;
  type: string; // 'application/pdf' | 'image/jpeg' | 'image/png' etc.
  dataUrl?: string;
  uploadDate: string;
}

export function normalizeSolarDate(dateStr: string): string {
  if (!dateStr) return "";
  const cleaned = dateStr.trim().replace(/[\.\-]/g, "/");
  const parts = cleaned.split("/");
  if (parts.length !== 3) return cleaned;
  const y = parts[0];
  const m = parts[1].padStart(2, "0");
  const d = parts[2].padStart(2, "0");
  return `${y}/${m}/${d}`;
}

// Consolidation engine: guarantees that each company name is registered strictly once
// and merges all status updates, rejection reasons, and call logs onto the single record
export function consolidateLegalAccounts(list: LegalAccount[]): LegalAccount[] {
  if (!Array.isArray(list)) return [];
  const map = new Map<string, LegalAccount>();

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rawName = (item.companyName || "").trim();
    const normName = normalizePersianSearchText(rawName);
    const cleanNat = (item.nationalId || "").replace(/\D/g, "");

    // Master key: normalized company name (if meaningful) or 11-digit national ID or ID
    const key = (normName && normName !== "نام شرکت")
      ? `comp_${normName}`
      : (cleanNat && cleanNat.length === 11 ? `nat_${cleanNat}` : `id_${item.id || map.size}`);

    if (!map.has(key)) {
      map.set(key, { ...item, callLogs: Array.isArray(item.callLogs) ? [...item.callLogs] : [] });
    } else {
      const existing = map.get(key)!;

      // Merge call logs without duplicate dates & results
      const mergedLogs = [...(existing.callLogs || [])];
      for (const log of (item.callLogs || [])) {
        const isDup = mergedLogs.some(
          l => l.date === log.date && l.expert === log.expert && l.result === log.result
        );
        if (!isDup) {
          mergedLogs.push(log);
        }
      }

      // Pick the more recent or updated status/reason
      const useItemStatus = Boolean(item.lastStatus && item.lastStatus !== "در انتظار تکمیل توسط کاربر") || !existing.lastStatus;

      const consolidated: LegalAccount = {
        ...existing,
        companyName: item.companyName || existing.companyName,
        adminName: item.adminName || existing.adminName,
        profileUrl: item.profileUrl || existing.profileUrl,
        nationalId: item.nationalId || existing.nationalId,
        registrationNumber: item.registrationNumber || existing.registrationNumber,
        companyPhone: item.companyPhone || existing.companyPhone,
        companyAddress: item.companyAddress || existing.companyAddress,
        postalCode: item.postalCode || existing.postalCode,
        signers: item.signers || existing.signers,
        signersRules: item.signersRules || existing.signersRules,
        prowal: item.prowal || existing.prowal,
        lastStatus: useItemStatus ? item.lastStatus : existing.lastStatus,
        phase: (item.phase === "approved" || existing.phase === "approved") ? "approved" : (item.phase === "processing" || existing.phase === "processing") ? "processing" : "initial",
        rejectionReason: item.rejectionReason || existing.rejectionReason,
        rejectionUpdatedAt: item.rejectionUpdatedAt || existing.rejectionUpdatedAt,
        expert: item.expert || existing.expert,
        lastUpdatedBy: item.lastUpdatedBy || existing.lastUpdatedBy || item.expert || existing.expert,
        lastUpdatedAt: item.lastUpdatedAt || existing.lastUpdatedAt,
        date: item.date && item.date > existing.date ? item.date : existing.date,
        callLogs: mergedLogs,
        formCompletionPercentage: Math.max(item.formCompletionPercentage || 0, existing.formCompletionPercentage || 0),
        subscriptionType: item.subscriptionType === "vip" || existing.subscriptionType === "vip" ? "vip" : "standard"
      };

      map.set(key, consolidated);
    }
  }

  return Array.from(map.values());
}

export const INITIAL_LEGAL_ACCOUNTS: LegalAccount[] = [];
