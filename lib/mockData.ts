import { RAW_WALLEX_CSV } from "./rawCsv";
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

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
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

export function parseWallexCsv(): LegalAccount[] {
  const lines = RAW_WALLEX_CSV.trim().split("\n");
  if (lines.length <= 1) return [];

  const accounts: LegalAccount[] = [];
  const seenIds = new Map<string, number>();

  // skip header
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const row = parseCsvLine(line);
    const date = normalizeSolarDate(row[0] || "");
    const expert = row[1]?.trim() || "آیگین";
    const lastStatus = row[2]?.trim() || "در انتظار تکمیل توسط کاربر";
    const profileUrl = row[3]?.trim() || "";
    const adminName = row[4]?.trim() || "";
    const companyName = row[5]?.trim() || "";
    const signers = row[6]?.trim() || "";
    const rejectionReason = row[7]?.trim() || "";
    const prowal = row[8]?.trim() || "";
    const expertSignatureEmailSentDate = normalizeSolarDate(row[9] || "");
    const userSignedEmailReceivedDate = normalizeSolarDate(row[10] || "");
    const wallexSignedContractSentDate = normalizeSolarDate(row[11] || "");

    const callLogs: CallLog[] = [];
    for (let j = 12; j < row.length; j += 5) {
      const logDateRaw = row[j];
      const logExpertRaw = row[j + 1];
      const logStatusRaw = row[j + 2];
      const logResultRaw = row[j + 3];
      const logRecallRaw = row[j + 4];

      if (logDateRaw || logStatusRaw || logResultRaw) {
        callLogs.push({
          date: normalizeSolarDate(logDateRaw || ""),
          expert: logExpertRaw?.trim() || "",
          status: logStatusRaw?.trim() || "",
          result: logResultRaw?.trim() || "",
          recallInterval: logRecallRaw?.trim() || ""
        });
      }
    }

    // Skip helper row if it has nothing meaningful
    if (!companyName && !adminName && !profileUrl && !lastStatus) {
      continue;
    }

    // Compute deterministic hash for fallback IDs and sample timestamps
    let hash = 0;
    const hashSeed = companyName || adminName || profileUrl || "user";
    for (let k = 0; k < hashSeed.length; k++) {
      hash = (hash << 5) - hash + hashSeed.charCodeAt(k);
      hash |= 0;
    }

    // Determine ID from URL: e.g. https://admin.wallex.ir/user/1247401530/legal-verification -> 1247401530
    let id = "";
    const match = profileUrl.match(/\/user\/(\d+)/);
    if (match) {
      id = match[1];
    } else if (prowal && /^\d+$/.test(prowal)) {
      id = prowal;
    } else {
      // Generate stable numeric ID fallback based on company name
      id = Math.abs(hash).toString();
    }

    // Resolve duplicates safely so every record has an absolutely unique react key
    if (seenIds.has(id)) {
      const count = seenIds.get(id)! + 1;
      seenIds.set(id, count);
      id = `${id}_${count}`;
    } else {
      seenIds.set(id, 1);
    }

    // Classify progress phases intelligently (سفید: اطلاعات اولیه، آبی: نزدیک تایید، سبز: تایید نهایی)
    let phase: StatusPhase = "initial";
    const statusLower = lastStatus.toLowerCase();
    
    if (
      statusLower.includes("تایید نهایی") || 
      statusLower.includes("سطح 2") || 
      statusLower.includes("سطح۲") || 
      statusLower.includes("اسدی") || 
      wallexSignedContractSentDate || 
      userSignedEmailReceivedDate
    ) {
      phase = "approved";
    } else if (
      statusLower.includes("ارسال ایمیل") || 
      statusLower.includes("ارسال قرارداد") || 
      statusLower.includes("پیگیری")
    ) {
      phase = "processing";
    }

    // Deterministic 11-digit corporate national ID (شناسه ملی ۱۱ رقمی اشخاص حقوقی)
    const rawDigits = id.replace(/\D/g, "");
    const nationalId = rawDigits.length >= 7 
      ? `1400${rawDigits.slice(-7)}` 
      : `1010${String(Math.abs(hash) % 9000000 + 1000000).padStart(7, "0")}`;

    const sampleHours = ["09:15", "10:30", "11:45", "13:20", "14:10", "15:40", "16:25", "17:05"];
    const rejectionHour = sampleHours[Math.abs(hash) % sampleHours.length];
    const rejectionUpdatedAt = rejectionReason ? `${date} - ${rejectionHour}` : undefined;

    accounts.push({
      id,
      nationalId,
      date,
      expert,
      lastUpdatedBy: expert,
      lastUpdatedAt: date,
      lastStatus,
      phase,
      profileUrl,
      adminName,
      companyName,
      signers,
      rejectionReason,
      rejectionUpdatedAt,
      prowal,
      subscriptionType: (accounts.length % 3 === 0) ? "vip" : "standard",
      expertSignatureEmailSentDate,
      userSignedEmailReceivedDate,
      wallexSignedContractSentDate,
      callLogs
    });
  }

  return consolidateLegalAccounts(accounts);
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
