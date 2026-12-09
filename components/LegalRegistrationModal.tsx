"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { 
  X, 
  Building2, 
  Users, 
  FileCheck2, 
  CreditCard, 
  PhoneCall, 
  Check, 
  AlertCircle, 
  Save, 
  ArrowRight, 
  ArrowLeft,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Upload,
  FileUp,
  Eye,
  Trash2,
  File,
  UserPlus,
  Plus,
  Crown,
  User
} from "lucide-react";
import { LegalAccount, CallLog, StatusPhase, UploadedDocument, SignatoryMember } from "@/lib/mockData";
import { getTodayShamsiString, normalizePersianSearchText, getCurrentTimeString, parseRejectionItems, formatRejectionItems } from "@/lib/utils";
import { AuthUser } from "@/lib/auth";
import ShamsiDatePicker from "./ShamsiDatePicker";

const SIGNATORY_ROLES = [
  "مدیرعامل",
  "رئیس هیئت مدیره",
  "نایب رئیس هیئت مدیره",
  "عضو موظف هیئت مدیره",
  "عضو غیرموظف هیئت مدیره",
  "وکیل قانونی / نماینده تام‌الاختیار",
  "قائم‌مقام مدیرعامل",
  "سایر"
];

function parseExistingSigners(str: string): SignatoryMember[] {
  if (!str || !str.trim()) return [];
  const parts = str.split(/[،,;\n]+/).map(p => p.trim()).filter(Boolean);
  return parts.map((part, index) => {
    const match = part.match(/^([^(]+)(?:\(([^)]+)\))?$/);
    if (match) {
      const name = match[1].trim();
      const meta = match[2] ? match[2].trim() : "";
      let role = "مدیرعامل";
      let natId = "";
      if (meta) {
        const idMatch = meta.match(/(?:کد\s*ملی\s*[:\s]*)?(\d{10})/);
        if (idMatch) {
          natId = idMatch[1];
        }
        const roleClean = meta.replace(/[-–]?\s*کد\s*ملی\s*[:\s]*\d+/, "").trim();
        if (roleClean) role = roleClean;
      }
      return {
        id: `sig_${Date.now()}_${index}`,
        fullName: name,
        nationalId: natId,
        role: role
      };
    }
    return {
      id: `sig_${Date.now()}_${index}`,
      fullName: part,
      nationalId: "",
      role: "صاحب امضا"
    };
  });
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "۰ بایت";
  const k = 1024;
  const sizes = ["بایت", "کیلوبایت", "مگابایت"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = (bytes / Math.pow(k, i)).toFixed(1);
  return `${val} ${sizes[i]}`;
}

interface LegalRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (account: LegalAccount) => void;
  initialAccount?: LegalAccount | null;
  existingAccounts?: LegalAccount[];
  experts: string[];
  initialMode?: string;
  currentUser?: AuthUser | null;
}

const COMPANY_TYPES = [
  "سهامی خاص",
  "سهامی عام",
  "با مسئولیت محدود",
  "تضامنی",
  "دانش‌بنیان",
  "تعاونی",
  "نسبی",
  "موسسه غیرتجاری",
  "سایر"
];

const STATUS_PRESETS = [
  "در پرروال ثبت شد",
  "برگشت از پرووال",
  "ارسال ایمیل برای کاربر",
  "سطح2-ارسال برای خانم اسدی",
  "ارسال قرارداد نهایی برای کاربر",
  "در انتظار تکمیل توسط کاربر",
  "سطح2-نیاز به ارسال مجدد قرارداد با وضوح بالا",
  "انصراف از ثبت نام"
];

const CALL_OUTCOMES = [
  "پروفایل تکمیل می‌نماید",
  "درخواست تماس مجدد در زمانی دیگر",
  "انصراف از فعالیت در حوزه ارزدیجیتال",
  "تماس بی‌پاسخ",
  "خاموش / عدم دسترسی"
];

const CALL_STATUSES = [
  "کاربر پاسخگو بود",
  "عدم پاسخگویی تماس",
  "دسترس نبودن / خاموش"
];

export default function LegalRegistrationModal({
  isOpen,
  onClose,
  onSave,
  initialAccount,
  existingAccounts,
  experts,
  currentUser,
}: LegalRegistrationModalProps) {
  // Tabs: 1 = Basic/Registry, 2 = Status & Evaluation, 3 = Signers & Admin, 4 = Gazette & Banking, 5 = Call Logs
  const [activeTab, setActiveTab] = useState<number>(1);
  const [validationError, setValidationError] = useState<string>("");
  const [validationSeverity, setValidationSeverity] = useState<"error" | "warning">("error");
  const [showFieldErrors, setShowFieldErrors] = useState<boolean>(false);

  // Form Fields - Basic
  const [id, setId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [nationalId, setNationalId] = useState("");

  // Check if company already exists to prevent duplicate entries
  const matchedExistingAccount = useMemo(() => {
    if (!existingAccounts || existingAccounts.length === 0 || initialAccount) return null;
    const cleanNat = nationalId.replace(/\D/g, "");
    if (cleanNat && cleanNat.length === 11) {
      const matchByNat = existingAccounts.find(x => (x.nationalId || "").replace(/\D/g, "") === cleanNat);
      if (matchByNat) return matchByNat;
    }
    const norm = normalizePersianSearchText(companyName);
    if (!norm || norm.length < 3 || norm === "نام شرکت") return null;
    return existingAccounts.find(x => normalizePersianSearchText(x.companyName) === norm) || null;
  }, [existingAccounts, companyName, nationalId, initialAccount]);

  const handleLoadExisting = (acc: LegalAccount) => {
    setId(acc.id);
    setCompanyName(acc.companyName || "");
    setSubscriptionType(acc.subscriptionType || "standard");
    setCompanyType(acc.companyType || "");
    setNationalId(acc.nationalId || "");
    setRegistrationNumber(acc.registrationNumber || "");
    setEconomicCode(acc.economicCode || "");
    setAdminName(acc.adminName || "");
    setCompanyPhone(acc.companyPhone || "");
    setCompanyAddress(acc.companyAddress || "");
    setPostalCode(acc.postalCode || "");
    setExpert((currentUser?.fullName?.trim()) || acc.expert || "آیگین صدیق");
    setProwal(acc.prowal || "");
    setDate(acc.date || date);
    setLastStatus(acc.lastStatus || STATUS_PRESETS[0]);
    setPhase(acc.phase || "initial");
    setRejectionItems(parseRejectionItems(acc.rejectionReason));
    setNewRejectionItem("");
    const loadToday = getTodayShamsiString() || "1405/03/04";
    const loadNowTime = getCurrentTimeString();
    setHasManualRejectionDate(false);
    setHasManualRejectionTime(false);
    setHasAutoTimestampTrigger(!acc.rejectionUpdatedAt);
    if (acc.rejectionUpdatedAt) {
      const parts = acc.rejectionUpdatedAt.split(" - ");
      setRejectionDate(parts[0] || loadToday);
      setRejectionTime(parts[1] || loadNowTime);
    } else {
      setRejectionDate(loadToday);
      setRejectionTime(loadNowTime);
    }
    setProfileUrl(acc.profileUrl || "");
    setSigners(acc.signers || "");
    if (acc.signatories && acc.signatories.length > 0) {
      setSignatories(acc.signatories);
    }
    setCallLogs(acc.callLogs ? [...acc.callLogs] : []);
  };
  const [subscriptionType, setSubscriptionType] = useState<'vip' | 'standard'>("standard");
  const [companyType, setCompanyType] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [economicCode, setEconomicCode] = useState("");
  const [registrationDate, setRegistrationDate] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Status & Phase
  const [expert, setExpert] = useState(experts[0] || "آیگین صدیق");
  const [prowal, setProwal] = useState("");
  const [date, setDate] = useState("1405/03/04");
  const [lastStatus, setLastStatus] = useState(STATUS_PRESETS[0]);
  const [phase, setPhase] = useState<StatusPhase>("initial");
  const [rejectionItems, setRejectionItems] = useState<string[]>([]);
  const [newRejectionItem, setNewRejectionItem] = useState("");
  const [rejectionDate, setRejectionDate] = useState("");
  const [rejectionTime, setRejectionTime] = useState("");
  const [hasManualRejectionDate, setHasManualRejectionDate] = useState(false);
  const [hasManualRejectionTime, setHasManualRejectionTime] = useState(false);
  const [hasAutoTimestampTrigger, setHasAutoTimestampTrigger] = useState(false);
  const [profileUrl, setProfileUrl] = useState("");

  // Signers & Governance
  const [adminName, setAdminName] = useState("");
  const [signers, setSigners] = useState("");
  const [signersRules, setSignersRules] = useState("");
  const [signatories, setSignatories] = useState<SignatoryMember[]>([]);

  // New signatory form state
  const [newSignerName, setNewSignerName] = useState("");
  const [newSignerNationalId, setNewSignerNationalId] = useState("");
  const [newSignerRole, setNewSignerRole] = useState(SIGNATORY_ROLES[0]);
  const [signerInputError, setSignerInputError] = useState("");

  // مدارک بارگذاری شده توسط کاربر (آگهی تغییرات و معرفی نامه)
  const [changesGazetteFile, setChangesGazetteFile] = useState<UploadedDocument | null>(null);
  const [introLetterFile, setIntroLetterFile] = useState<UploadedDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);

  // Legal Documents & Gazette
  const [newspaperNumber, setNewspaperNumber] = useState("");
  const [gazetteVerified, setGazetteVerified] = useState(false);
  const [hasStatute, setHasStatute] = useState(false);
  const [hasEstablishmentAd, setHasEstablishmentAd] = useState(false);
  const [hasBoardChanges, setHasBoardChanges] = useState(false);

  // Financial & Banking
  const [iban, setIban] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankName, setBankName] = useState("بانک ملی ایران");
  const [wallexSignedSent, setWallexSignedSent] = useState("");
  const [userSignedReceived, setUserSignedReceived] = useState("");
  const [wallexContractSent, setWallexContractSent] = useState("");

  // Call Logs
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [newCallDate, setNewCallDate] = useState("1405/03/04");
  const [newCallExpert, setNewCallExpert] = useState(experts[0] || "آیگین صدیق");
  const [newCallStatus, setNewCallStatus] = useState(CALL_STATUSES[0]);
  const [newCallOutcome, setNewCallOutcome] = useState(CALL_OUTCOMES[0]);
  const [newCallInterval, setNewCallInterval] = useState("");

  // Auto-fill from initialAccount when opened
  useEffect(() => {
    if (!isOpen) return;

    const today = getTodayShamsiString() || "1405/03/04";
    const nowTime = getCurrentTimeString();
    setValidationError("");
    setValidationSeverity("error");
    setShowFieldErrors(false);
    setActiveTab(1);
    setHasManualRejectionDate(false);
    setHasManualRejectionTime(false);

    if (initialAccount) {
      setId(initialAccount.id || "");
      setCompanyName(initialAccount.companyName || "");
      setSubscriptionType(initialAccount.subscriptionType || "standard");
      setCompanyType(initialAccount.companyType || "");
      setNationalId(initialAccount.nationalId || "");
      setRegistrationNumber(initialAccount.registrationNumber || "");
      setEconomicCode(initialAccount.economicCode || "");
      setAdminName(initialAccount.adminName || "");
      setRegistrationDate(initialAccount.registrationDate || initialAccount.companyPhone || "");
      setCompanyPhone(initialAccount.companyPhone || "");
      setCompanyAddress(initialAccount.companyAddress || "");
      setPostalCode(initialAccount.postalCode || "");
      const initialExp = (currentUser?.fullName?.trim()) || initialAccount.expert || experts[0] || "آیگین صدیق";
      setExpert(initialExp);
      setNewCallExpert(currentUser?.fullName?.trim() || initialExp);
      setProwal(initialAccount.prowal || "");
      setDate(initialAccount.date || today);
      setLastStatus(initialAccount.lastStatus || STATUS_PRESETS[0]);
      setPhase(initialAccount.phase || "initial");
      setRejectionItems(parseRejectionItems(initialAccount.rejectionReason));
      setNewRejectionItem("");
      setHasAutoTimestampTrigger(!initialAccount.rejectionUpdatedAt);
      if (initialAccount.rejectionUpdatedAt) {
        const parts = initialAccount.rejectionUpdatedAt.split(" - ");
        setRejectionDate(parts[0] || today);
        setRejectionTime(parts[1] || nowTime);
      } else {
        setRejectionDate(today);
        setRejectionTime(nowTime);
      }
      setProfileUrl(initialAccount.profileUrl || "");
      setSigners(initialAccount.signers || "");
      if (initialAccount.signatories && initialAccount.signatories.length > 0) {
        setSignatories(initialAccount.signatories);
      } else if (initialAccount.signers) {
        setSignatories(parseExistingSigners(initialAccount.signers));
      } else {
        setSignatories([]);
      }
      setSignersRules(initialAccount.signersRules || "");
      setNewspaperNumber(initialAccount.newspaperNumber || "");
      setGazetteVerified(!!initialAccount.gazetteVerified);
      setHasStatute(!!initialAccount.hasStatute);
      setHasEstablishmentAd(!!initialAccount.hasEstablishmentAd);
      setHasBoardChanges(!!initialAccount.hasBoardChanges);
      setIban(initialAccount.iban || "");
      setAccountNumber(initialAccount.accountNumber || "");
      setBankName(initialAccount.bankName || "بانک ملی ایران");
      setWallexSignedSent(initialAccount.expertSignatureEmailSentDate || "");
      setUserSignedReceived(initialAccount.userSignedEmailReceivedDate || "");
      setWallexContractSent(initialAccount.wallexSignedContractSentDate || "");
      setCallLogs(initialAccount.callLogs ? [...initialAccount.callLogs] : []);
      setChangesGazetteFile(initialAccount.changesGazetteFile || null);
      setIntroLetterFile(initialAccount.introLetterFile || null);
    } else {
      // Create new clean account
      const randomUid = Math.floor(100000000 + Math.random() * 900000000).toString();
      const defaultExp = (currentUser?.fullName?.trim()) || experts[0] || "آیگین صدیق";
      setId(randomUid);
      setCompanyName("");
      setSubscriptionType("standard");
      setCompanyType("");
      setNationalId("");
      setRegistrationNumber("");
      setEconomicCode("");
      setAdminName("");
      setRegistrationDate("");
      setCompanyPhone("");
      setCompanyAddress("");
      setPostalCode("");
      setExpert(defaultExp);
      setNewCallExpert(defaultExp);
      setProwal("");
      setDate(today);
      setLastStatus(STATUS_PRESETS[0]);
      setPhase("initial");
      setRejectionItems([]);
      setNewRejectionItem("");
      setHasAutoTimestampTrigger(true);
      setRejectionDate(today);
      setRejectionTime(nowTime);
      setProfileUrl("");
      setSigners("");
      setSignatories([]);
      setSignersRules("");
      setNewspaperNumber("");
      setGazetteVerified(false);
      setHasStatute(false);
      setHasEstablishmentAd(false);
      setHasBoardChanges(false);
      setIban("");
      setAccountNumber("");
      setBankName("بانک ملی ایران");
      setWallexSignedSent("");
      setUserSignedReceived("");
      setWallexContractSent("");
      setCallLogs([]);
      setChangesGazetteFile(null);
      setIntroLetterFile(null);
    }

    setNewSignerName("");
    setNewSignerNationalId("");
    setNewSignerRole(SIGNATORY_ROLES[0]);
    setSignerInputError("");
    setNewCallDate(today);
  }, [isOpen, initialAccount, experts, currentUser]);

  // Keep rejection time/date automatically synced with live time unless manually overridden
  useEffect(() => {
    if (!isOpen || !hasAutoTimestampTrigger || hasManualRejectionTime) return;
    const syncCurrentDateTime = () => {
      setRejectionTime(getCurrentTimeString());
      if (!hasManualRejectionDate) {
        setRejectionDate(getTodayShamsiString() || "1405/03/04");
      }
    };
    syncCurrentDateTime();
    const timer = setInterval(syncCurrentDateTime, 15000);
    return () => clearInterval(timer);
  }, [isOpen, hasAutoTimestampTrigger, hasManualRejectionTime, hasManualRejectionDate]);

  const markAutoTimestamp = () => {
    setHasAutoTimestampTrigger(true);
    if (!hasManualRejectionDate) {
      setRejectionDate(getTodayShamsiString() || "1405/03/04");
    }
    if (!hasManualRejectionTime) {
      setRejectionTime(getCurrentTimeString());
    }
  };

  // File upload handler for PDF & JPEG/PNG documents
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (doc: UploadedDocument | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setValidationError("حجم فایل انتخابی بیشتر از ۱۵ مگابایت است.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setter({
        name: file.name,
        size: formatBytes(file.size),
        type: file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg"),
        dataUrl: result,
        uploadDate: getTodayShamsiString() || "۱۴۰۳/۰۳/۰۴",
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Calculate completion percentage
  const calculateCompletion = () => {
    let score = 0;
    if (companyName.trim()) score += 20;
    if (adminName.trim()) score += 20;
    if (changesGazetteFile || signers.trim() || signatories.length > 0) score += 25;
    if (introLetterFile) score += 15;
    if (signersRules.trim()) score += 10;
    if (newspaperNumber.trim() || wallexSignedSent.trim() || wallexContractSent.trim()) score += 10;
    return Math.min(score, 100);
  };

  const handleAddSignatory = () => {
    setSignerInputError("");
    if (!newSignerName.trim()) {
      setSignerInputError("لطفاً نام و نام خانوادگی صاحب امضا را وارد کنید.");
      return;
    }
    const cleanNatId = newSignerNationalId.trim();
    if (cleanNatId && (cleanNatId.length !== 10 || !/^\d+$/.test(cleanNatId))) {
      setSignerInputError("کد ملی باید دقیقاً ۱۰ رقم عددی باشد.");
      return;
    }
    const newMember: SignatoryMember = {
      id: `sig_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      fullName: newSignerName.trim(),
      nationalId: cleanNatId,
      role: newSignerRole.trim() || "صاحب امضا",
    };
    const updated = [...signatories, newMember];
    setSignatories(updated);
    const synced = updated
      .map(s => `${s.fullName} (${s.role}${s.nationalId ? ` - کد ملی: ${s.nationalId}` : ""})`)
      .join("، ");
    setSigners(synced);

    setNewSignerName("");
    setNewSignerNationalId("");
    setNewSignerRole(SIGNATORY_ROLES[0]);
  };

  const handleRemoveSignatory = (idToRemove: string) => {
    const updated = signatories.filter(s => s.id !== idToRemove);
    setSignatories(updated);
    const synced = updated
      .map(s => `${s.fullName} (${s.role}${s.nationalId ? ` - کد ملی: ${s.nationalId}` : ""})`)
      .join("، ");
    setSigners(synced);
  };

  const handleAddCallLog = () => {
    if (!newCallOutcome) return;
    const log: CallLog = {
      date: newCallDate,
      expert: newCallExpert,
      status: newCallStatus,
      result: newCallOutcome,
      recallInterval: newCallInterval.trim() || undefined
    };
    setCallLogs([log, ...callLogs]);
    if (newCallExpert) {
      setExpert(newCallExpert);
    }
    setNewCallInterval("");
  };

  const handleRemoveCallLog = (indexToRemove: number) => {
    setCallLogs(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const validateTab = (tabId: number): string | null => {
    if (tabId === 1) {
      const missing: string[] = [];
      if (!date.trim()) missing.push("تاریخ ثبت نام در والکس");
      if (!profileUrl.trim()) missing.push("لینک ادمین حقوقی یا ID کاربر");
      if (!expert.trim()) missing.push("کارشناس حقوقی مسئول");
      if (!companyName.trim()) missing.push("نام شرکت");
      if (!nationalId.trim()) missing.push("شناسه ملی شرکت");
      if (!companyType.trim()) missing.push("نوع وضعیت شرکت");

      if (missing.length > 0) {
        return `لطفاً تمامی اطلاعات الزامی شرکت را تکمیل نمایید: ${missing.join("، ")}`;
      }
      if (nationalId.trim().length !== 11) {
        return "شناسه ملی شرکت باید دقیقاً ۱۱ رقم عددی باشد.";
      }
    }

    if (tabId === 2) {
      const missing: string[] = [];
      if (!adminName.trim()) missing.push("نام نماینده / ادمین اکانت کاربری والکس");
      if (signatories.length === 0 && !signers.trim()) missing.push("حداقل یک صاحب امضا (دکمه ثبت و افزودن شخص)");
      if (!signersRules.trim()) missing.push("نحوه حق امضای تعهدآور شرکت");

      if (missing.length > 0) {
        return `لطفاً تمامی اطلاعات الزامی صاحبین امضا را تکمیل نمایید: ${missing.join("، ")}`;
      }
    }

    return null;
  };

  const getNavigationWarning = (targetTabId: number): string | null => {
    const warnings: string[] = [];
    const maxCheckTab = Math.min(2, Math.max(activeTab, targetTabId - 1));
    for (let t = 1; t <= maxCheckTab; t++) {
      const err = validateTab(t);
      if (err) {
        const tabLabel = t === 1 ? "مشخصات ثبتی و شرکتی" : "مشخصات صاحبین امضا";
        warnings.push(`${tabLabel}: ${err.replace(/^لطفاً تمامی اطلاعات الزامی (?:شرکت|صاحبین امضا) را تکمیل نمایید:\s*/, "")}`);
      }
    }
    if (warnings.length === 0) return null;
    return `توجه: برای ثبت نهایی پرونده، تکمیل تمامی فیلدهای الزامی ضروری است (${warnings.join(" | ")})`;
  };

  const handleTabChange = (targetTabId: number) => {
    const warning = getNavigationWarning(targetTabId);
    if (warning) {
      setValidationError(warning);
      setValidationSeverity("warning");
      setShowFieldErrors(true);
    } else {
      setValidationError("");
      setValidationSeverity("error");
      setShowFieldErrors(false);
    }
    if (targetTabId === 3 && hasAutoTimestampTrigger) {
      if (!hasManualRejectionDate) {
        setRejectionDate(getTodayShamsiString() || "1405/03/04");
      }
      if (!hasManualRejectionTime) {
        setRejectionTime(getCurrentTimeString());
      }
    }
    setActiveTab(targetTabId);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setValidationError("");

    const tab1Error = validateTab(1);
    if (tab1Error) {
      setValidationError(tab1Error);
      setValidationSeverity("error");
      setShowFieldErrors(true);
      setActiveTab(1);
      return;
    }

    const tab2Error = validateTab(2);
    if (tab2Error) {
      setValidationError(tab2Error);
      setValidationSeverity("error");
      setShowFieldErrors(true);
      setActiveTab(2);
      return;
    }

    setShowFieldErrors(false);

    const completion = calculateCompletion();

    const formattedSigners = signers.trim() || signatories.map(s => `${s.fullName} (${s.role}${s.nationalId ? ` - کد ملی: ${s.nationalId}` : ""})`).join("، ");
    const finalExpert = (currentUser?.fullName?.trim()) || expert.trim() || "آیگین صدیق";
    const today = getTodayShamsiString() || "1405/03/04";

    const finalId = matchedExistingAccount ? matchedExistingAccount.id : (id || Math.floor(100000000 + Math.random() * 900000000).toString());

    const combinedRejectionItems = [
      ...rejectionItems,
      ...(newRejectionItem.trim() ? [newRejectionItem.trim()] : []),
    ];
    const finalRejectionReason = formatRejectionItems(combinedRejectionItems);

    const nowTime = getCurrentTimeString();
    const effectiveRejectionDate = (!hasManualRejectionDate && hasAutoTimestampTrigger)
      ? today
      : (rejectionDate.trim() || today);
    const effectiveRejectionTime = (!hasManualRejectionTime && hasAutoTimestampTrigger)
      ? nowTime
      : (rejectionTime.trim() || nowTime);
    const finalRejectionUpdatedAt = `${effectiveRejectionDate} - ${effectiveRejectionTime}`;

    const account: LegalAccount = {
      id: finalId,
      companyName: companyName.trim(),
      subscriptionType,
      adminName: adminName.trim(),
      signers: formattedSigners,
      signatories,
      signersRules: signersRules.trim(),
      lastStatus: lastStatus.trim(),
      expert: finalExpert,
      lastUpdatedBy: finalExpert,
      lastUpdatedAt: today,
      prowal: prowal.trim(),
      date: initialAccount?.date || date || today,
      phase,
      rejectionReason: finalRejectionReason,
      rejectionUpdatedAt: finalRejectionUpdatedAt,
      profileUrl: profileUrl || `https://wallex.ir/admin/users/${id}`,
      callLogs,
      nationalId: nationalId.trim(),
      registrationNumber: registrationNumber.trim(),
      companyType,
      postalCode: postalCode.trim(),
      registrationDate: registrationDate.trim(),
      companyPhone: registrationDate.trim() || companyPhone.trim(),
      companyAddress: companyAddress.trim(),
      iban: iban.trim(),
      accountNumber: accountNumber.trim(),
      bankName: bankName.trim(),
      economicCode: economicCode.trim(),
      newspaperNumber: newspaperNumber.trim(),
      gazetteVerified,
      hasStatute,
      hasEstablishmentAd,
      expertSignatureEmailSentDate: wallexSignedSent.trim(),
      userSignedEmailReceivedDate: userSignedReceived.trim(),
      wallexSignedContractSentDate: wallexContractSent.trim(),
      formCompletionPercentage: completion,
      changesGazetteFile,
      introLetterFile
    };

    onSave(account);
    onClose();
  };

  if (!isOpen) return null;

  const completionPct = calculateCompletion();

  const tabs = [
    { id: 1, label: "مشخصات ثبتی و شرکتی", icon: Building2 },
    { id: 2, label: "مشخصات صاحبین امضا", icon: Users },
    { id: 3, label: "وضعیت پرونده", icon: ShieldCheck },
    { id: 4, label: "ثبت مکالمات و پیگیری", icon: PhoneCall },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col text-slate-800 dark:text-slate-100 overflow-hidden"
        dir="rtl"
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-850/50">
          <div className="flex items-center gap-3">
            <div className="h-10 px-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-2xs">
              <Image
                src="/assets/aistudio/image_c21ed8d6.png"
                alt="Wallex"
                width={80}
                height={24}
                className="h-6 w-auto object-contain"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {initialAccount ? `ویرایش و تکمیل پرونده حقوقی (${initialAccount.companyName})` : "فرم جامع ثبت پرونده و احراز هویت حقوقی"}
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300">
                  {currentUser?.fullName ? `کارشناس فعال: ${currentUser.fullName}` : "دسترسی کارشناس حقوقی"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title="بستن پنجره"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* File ID Strip */}
        <div className="px-6 py-2 bg-slate-100/60 dark:bg-slate-850 border-b border-slate-100 dark:border-slate-800 flex items-center justify-end text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[11px]">شناسه پرونده (کد کاربری):</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">{id || "---"}</span>
          </div>
        </div>

        {/* Unified Tab Bar */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 overflow-x-auto">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Validation Error / Warning Message */}
        {validationError && (
          <div
            className={`mx-6 mt-4 p-3 rounded-xl border text-xs flex items-center gap-2 font-medium ${
              validationSeverity === "warning"
                ? "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200"
                : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300"
            }`}
          >
            {validationSeverity === "warning" ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{validationError}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* TAB 1: Company Profile & Registry */}
          {activeTab === 1 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <span>مشخصات پایه ثبتی و هویتی شرکت</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xs flex flex-col justify-between">
                  <ShamsiDatePicker
                    label="تاریخ ثبت نام در والکس"
                    value={date}
                    onChange={setDate}
                    required
                    hasError={showFieldErrors && !date.trim()}
                  />
                </div>

                <div className="p-4 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-2 shadow-2xs">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>لینک ادمین حقوقی یا ID کاربر <span className="text-rose-500">*</span></span>
                    {(profileUrl || id) && (
                      <a
                        href={profileUrl || `https://wallex.ir/admin/users/${id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-normal"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>باز کردن لینک ادمین</span>
                      </a>
                    )}
                  </label>
                  <input
                    type="text"
                    value={profileUrl}
                    onChange={e => {
                      const val = e.target.value;
                      setProfileUrl(val);
                      const match = val.match(/\d+/);
                      if (match) {
                        setId(match[0]);
                      }
                    }}
                    className={`w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border ${
                      showFieldErrors && !profileUrl.trim()
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:ring-blue-500/20"
                    } rounded-xl text-sm focus:outline-none focus:ring-2 font-mono text-left`}
                    dir="ltr"
                  />
                </div>

                {/* کارشناس مسئول پرونده و نوع وضعیت شرکت در کنار هم */}
                <div className="sm:col-span-1 p-3 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-2xl space-y-1.5 shadow-2xs flex flex-col justify-between">
                  <label className="block text-xs font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>کارشناس حقوقی مسئول <span className="text-rose-500">*</span></span>
                  </label>
                  <select
                    value={expert}
                    onChange={e => setExpert(e.target.value)}
                    className={`w-full px-3 py-1.5 bg-white dark:bg-slate-900 border ${
                      showFieldErrors && !expert.trim()
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-blue-300 dark:border-blue-800 focus:border-blue-500 focus:ring-blue-500/20"
                    } rounded-xl text-xs font-bold text-blue-950 dark:text-blue-100 focus:outline-none focus:ring-2 cursor-pointer`}
                  >
                    {experts.map(exp => (
                      <option key={exp} value={exp}>
                        {exp}
                      </option>
                    ))}
                    {!experts.includes(expert) && expert && (
                      <option value={expert}>{expert}</option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-1 p-3 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-1.5 shadow-2xs flex flex-col justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>نوع وضعیت شرکت <span className="text-rose-500">*</span></span>
                  </label>
                  <select
                    value={companyType}
                    onChange={e => setCompanyType(e.target.value)}
                    className={`w-full px-3 py-1.5 bg-white dark:bg-slate-900 border ${
                      showFieldErrors && !companyType.trim()
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:ring-blue-500/20"
                    } rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 cursor-pointer`}
                  >
                    <option value="">انتخاب نوع شرکت...</option>
                    {COMPANY_TYPES.map(type => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                    {!COMPANY_TYPES.includes(companyType) && companyType && (
                      <option value={companyType}>{companyType}</option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-1 p-4 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-2 shadow-2xs">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    نام شرکت <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={e => setCompanyName(e.target.value)}
                    className={`w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border ${
                      showFieldErrors && !companyName.trim()
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:ring-blue-500/20"
                    } rounded-xl text-sm focus:outline-none focus:ring-2`}
                  />
                </div>

                <div className="sm:col-span-1 p-4 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-2 shadow-2xs">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>شناسه ملی شرکت <span className="text-rose-500">*</span></span>
                    {nationalId && (
                      <span className={`text-[10px] font-mono font-bold ${nationalId.length === 11 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                        {nationalId.length} / ۱۱ رقم
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    value={nationalId}
                    onChange={e => {
                      const val = e.target.value.replace(/\D/g, "");
                      setNationalId(val);
                    }}
                    className={`w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border ${
                      showFieldErrors && (!nationalId.trim() || nationalId.trim().length !== 11)
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:ring-blue-500/20"
                    } rounded-xl text-sm focus:outline-none focus:ring-2 font-mono text-left`}
                    dir="ltr"
                  />
                </div>

                {matchedExistingAccount && (
                  <div className="sm:col-span-2 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <p className="font-bold">شرکت «{matchedExistingAccount.companyName}» قبلاً در سامانه ثبت شده است.</p>
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">برای جلوگیری از ایجاد رکورد تکراری، اطلاعات جدید و سوابق پیگیری مستقیماً بر روی همین پرونده به‌روزرسانی خواهند شد.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadExisting(matchedExistingAccount)}
                      className="px-3 py-1.5 bg-amber-200 hover:bg-amber-300 dark:bg-amber-800 dark:hover:bg-amber-700 text-amber-900 dark:text-amber-100 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      بارگذاری پرونده موجود
                    </button>
                  </div>
                )}

                {/* بخش نوع اشتراک حقوقی */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    نوع اشتراک حقوقی <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setSubscriptionType("vip")}
                      className={`p-3 sm:p-3.5 rounded-2xl border-2 flex items-center justify-between transition-all cursor-pointer ${
                        subscriptionType === "vip"
                          ? "bg-amber-500/10 dark:bg-amber-950/40 border-amber-500 text-amber-950 dark:text-amber-200 shadow-sm shadow-amber-500/10 ring-2 ring-amber-500/20"
                          : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                          subscriptionType === "vip" 
                            ? "bg-amber-500 text-white shadow-xs shadow-amber-500/30" 
                            : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                        }`}>
                          <Crown className="w-5 h-5" />
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-black block">ویژه VIP</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">حساب شرکتی با سقف واریز/برداشت ویژه و پشتیبانی اختصاصی</span>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                        subscriptionType === "vip" 
                          ? "border-amber-500 bg-amber-500 text-white" 
                          : "border-slate-300 dark:border-slate-600"
                      }`}>
                        {subscriptionType === "vip" && <Check className="w-3 h-3" />}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSubscriptionType("standard")}
                      className={`p-3 sm:p-3.5 rounded-2xl border-2 flex items-center justify-between transition-all cursor-pointer ${
                        subscriptionType === "standard"
                          ? "bg-blue-500/10 dark:bg-blue-950/40 border-blue-500 text-blue-950 dark:text-blue-200 shadow-sm shadow-blue-500/10 ring-2 ring-blue-500/20"
                          : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                          subscriptionType === "standard" 
                            ? "bg-blue-600 text-white shadow-xs shadow-blue-500/30" 
                            : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                        }`}>
                          <ShieldCheck className="w-4.5 h-4.5" />
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-black block">عادی استاندارد</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">حساب شرکتی عمومی والکس طبق ضوابط استاندارد</span>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                        subscriptionType === "standard" 
                          ? "border-blue-500 bg-blue-500 text-white" 
                          : "border-slate-300 dark:border-slate-600"
                      }`}>
                        {subscriptionType === "standard" && <Check className="w-3 h-3" />}
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Signers & Admin */}
          {activeTab === 2 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>مشخصات صاحبین امضا</span>
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    نام نماینده / ادمین اکانت کاربری والکس به همراه کد ملی <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={e => setAdminName(e.target.value)}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border ${
                      showFieldErrors && !adminName.trim()
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-blue-500"
                    } rounded-xl text-sm focus:outline-none`}
                  />
                </div>

                {/* کادر صاحبان امضا به همراه کدملی و سمت */}
                <div className={`p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border ${
                  showFieldErrors && signatories.length === 0 && !signers.trim()
                    ? "border-rose-500 ring-2 ring-rose-500/20"
                    : "border-slate-200 dark:border-slate-700"
                } space-y-4`}>
                  {/* هدر کادر */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold flex-shrink-0">
                        <Users className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          صاحبان امضا به همراه کدملی و سمت <span className="text-rose-500">*</span>
                        </h4>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 self-start sm:self-auto font-mono">
                      <span>{signatories.length} نفر ثبت شده</span>
                    </span>
                  </div>

                  {/* لیست اشخاص ثبت شده */}
                  {signatories.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        لیست صاحبان امضای مجاز:
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {signatories.map((sig, idx) => (
                          <div
                            key={sig.id || idx}
                            className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl flex items-center justify-between gap-3 shadow-2xs hover:border-blue-300 dark:hover:border-blue-700 transition-all"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-xs flex-shrink-0">
                                {idx + 1}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {sig.fullName}
                                </div>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded border border-blue-200 dark:border-blue-900">
                                    {sig.role}
                                  </span>
                                  {sig.nationalId ? (
                                    <span className="text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded" dir="ltr">
                                      کد ملی: {sig.nationalId}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-slate-400">
                                      کد ملی ثبت نشده
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveSignatory(sig.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                              title="حذف این صاحب امضا"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* فرم ثبت شخص جدید */}
                  <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl space-y-3 shadow-2xs">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>افزودن شخص جدید:</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* نام و نام خانوادگی */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          نام و نام خانوادگی <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newSignerName}
                          onChange={e => {
                            setNewSignerName(e.target.value);
                            if (signerInputError) setSignerInputError("");
                          }}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSignatory();
                            }
                          }}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      {/* کد ملی ۱۰ رقمی */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          کد ملی (۱۰ رقم)
                        </label>
                        <input
                          type="text"
                          maxLength={10}
                          value={newSignerNationalId}
                          onChange={e => {
                            const val = e.target.value.replace(/\D/g, "");
                            setNewSignerNationalId(val);
                            if (signerInputError) setSignerInputError("");
                          }}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSignatory();
                            }
                          }}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-500"
                          dir="ltr"
                        />
                      </div>

                      {/* سمت در شرکت */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          سمت در شرکت
                        </label>
                        <select
                          value={newSignerRole}
                          onChange={e => setNewSignerRole(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
                        >
                          {SIGNATORY_ROLES.map(role => (
                            <option key={role} value={role}>{role}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {signerInputError && (
                      <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>{signerInputError}</span>
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleAddSignatory}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ثبت و افزودن شخص</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* نحوه حق امضای تعهدآور شرکت */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    نحوه حق امضای تعهدآور شرکت <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={signersRules}
                    onChange={e => setSignersRules(e.target.value)}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border ${
                      showFieldErrors && !signersRules.trim()
                        ? "border-rose-500 ring-2 ring-rose-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-blue-500"
                    } rounded-xl text-sm focus:outline-none`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Status & Legal Evaluation */}
          {activeTab === 3 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>وضعیت پرونده</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-2 p-4 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-2 shadow-2xs">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>وضعیت پرونده</span>
                  </label>
                  <select
                    value={lastStatus}
                    onChange={e => {
                      const newStatus = e.target.value;
                      setLastStatus(newStatus);
                      if (newStatus === "در انتظار تکمیل توسط کاربر" || newStatus === "انصراف از ثبت نام") {
                        setPhase("initial");
                      } else {
                        setPhase("processing");
                      }
                      markAutoTimestamp();
                    }}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 cursor-pointer font-bold"
                  >
                    {STATUS_PRESETS.map(status => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                    {!STATUS_PRESETS.includes(lastStatus) && lastStatus && (
                      <option value={lastStatus}>{lastStatus}</option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-1 p-4 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl space-y-2">
                  <label className="block text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>شماره ثبت پرووال</span>
                  </label>
                  <input
                    type="text"
                    value={prowal}
                    onChange={e => setProwal(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 rounded-xl text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 font-mono text-right"
                  />
                </div>


                <div className="sm:col-span-2 lg:col-span-3 p-4 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>دلیل عدم تایید مدارک</span>
                      {rejectionItems.length > 0 && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800">
                          {rejectionItems.length} مورد
                        </span>
                      )}
                    </label>

                    {/* Quick Button to reset to automatic current date & time */}
                    <button
                      type="button"
                      onClick={() => {
                        setHasManualRejectionDate(false);
                        setHasManualRejectionTime(false);
                        setHasAutoTimestampTrigger(true);
                        setRejectionDate(getTodayShamsiString() || "1405/03/04");
                        setRejectionTime(getCurrentTimeString());
                      }}
                      className="text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:text-rose-900 dark:hover:text-rose-100 flex items-center gap-1.5 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 transition-colors cursor-pointer shadow-xs"
                      title="تنظیم خودکار تاریخ امروز و ساعت فعلی"
                    >
                      <Clock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>ثبت تاریخ و ساعت فعلی</span>
                    </button>
                  </div>

                  {/* لیست موارد ثبت‌شده عدم تایید */}
                  {rejectionItems.length > 0 && (
                    <div className="space-y-2">
                      {rejectionItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 p-2 bg-white/95 dark:bg-slate-900/95 border border-rose-200 dark:border-rose-800/80 rounded-xl shadow-2xs"
                        >
                          <span className="w-6 h-6 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={item}
                            onChange={e => {
                              const updated = [...rejectionItems];
                              updated[idx] = e.target.value;
                              setRejectionItems(updated);
                              markAutoTimestamp();
                            }}
                            className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-rose-950 dark:text-rose-100 focus:outline-none px-1"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = rejectionItems.filter((_, i) => i !== idx);
                              setRejectionItems(updated);
                              markAutoTimestamp();
                            }}
                            className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors cursor-pointer shrink-0"
                            title="حذف این مورد"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* افزودن مورد جدید */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newRejectionItem}
                      onChange={e => {
                        const val = e.target.value;
                        setNewRejectionItem(val);
                        if (val.trim()) {
                          markAutoTimestamp();
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const trimmed = newRejectionItem.trim();
                          if (!trimmed) return;
                          setRejectionItems(prev => [...prev, trimmed]);
                          setNewRejectionItem("");
                          markAutoTimestamp();
                        }
                      }}
                      placeholder="شرح مورد عدم تایید مدارک را بنویسید و افزودن را بزنید..."
                      className="flex-1 px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100 rounded-xl text-sm focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newRejectionItem.trim();
                        if (!trimmed) return;
                        setRejectionItems(prev => [...prev, trimmed]);
                        setNewRejectionItem("");
                        markAutoTimestamp();
                      }}
                      className="px-3.5 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن مورد</span>
                    </button>
                  </div>

                  {/* تاریخ و ساعت به‌روزرسانی و ثبت عدم تایید مدارک */}
                  <div className="pt-2.5 border-t border-rose-200/70 dark:border-rose-900/50">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <ShamsiDatePicker
                          label="تاریخ به‌روزرسانی / عدم تایید مدارک"
                          value={rejectionDate}
                          onChange={val => {
                            setRejectionDate(val);
                            setHasManualRejectionDate(true);
                          }}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-rose-700 dark:text-rose-300 mb-1 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                            <span>ساعت به‌روزرسانی / عدم تایید</span>
                          </span>
                          {rejectionTime && (
                            <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400 font-bold">
                              ساعت: {rejectionTime}{hasAutoTimestampTrigger && !hasManualRejectionTime ? " (ثبت خودکار)" : ""}
                            </span>
                          )}
                        </label>
                        <input
                          type="time"
                          value={rejectionTime}
                          onChange={e => {
                            setRejectionTime(e.target.value);
                            setHasManualRejectionTime(Boolean(e.target.value));
                          }}
                          className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-mono text-center text-rose-950 dark:text-rose-100 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <ShamsiDatePicker
                    label="تاریخ ارسال ایمیل جهت امضا قرارداد توسط کارشناس"
                    value={wallexSignedSent}
                    onChange={setWallexSignedSent}
                  />
                </div>

                <div>
                  <ShamsiDatePicker
                    label="تاریخ ارسال ایمیل امضا شده از طرف کاربر"
                    value={userSignedReceived}
                    onChange={setUserSignedReceived}
                  />
                </div>

                <div>
                  <ShamsiDatePicker
                    label="ارسال نسخه  قرارداد امضا شده(والکس) برای کاربر"
                    value={wallexContractSent}
                    onChange={setWallexContractSent}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Call Logs & Follow-ups */}
          {activeTab === 4 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-blue-600" />
                <span>ثبت و مشاهده تاریخچه تماس‌ها و پیگیری‌ها</span>
              </h3>

              {/* Add New Call Form */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">ثبت تماس جدید با نماینده شرکت:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <ShamsiDatePicker
                    label="تاریخ تماس"
                    value={newCallDate}
                    onChange={setNewCallDate}
                  />

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center justify-between">
                      <span>کارشناس تماس‌گیرنده</span>
                      {currentUser?.fullName && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                          {currentUser.fullName} (شما)
                        </span>
                      )}
                    </label>
                    <select
                      value={newCallExpert}
                      onChange={e => setNewCallExpert(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs cursor-pointer font-bold"
                    >
                      {experts.map(exp => (
                        <option key={exp} value={exp}>
                          {exp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">وضعیت پاسخگویی</label>
                    <select
                      value={newCallStatus}
                      onChange={e => setNewCallStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs cursor-pointer"
                    >
                      {CALL_STATUSES.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">نتیجه مکالمه</label>
                    <select
                      value={newCallOutcome}
                      onChange={e => setNewCallOutcome(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs cursor-pointer"
                    >
                      {CALL_OUTCOMES.map(o => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">بازه پیگیری بعدی</label>
                    <input
                      type="text"
                      value={newCallInterval}
                      onChange={e => setNewCallInterval(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="text-left pt-1">
                  <button
                    type="button"
                    onClick={handleAddCallLog}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
                  >
                    + افزودن به تاریخچه تماس‌ها
                  </button>
                </div>
              </div>

              {/* Call Logs List */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  تاریخچه مکالمات ثبت‌شده ({callLogs.length}):
                </span>
                {callLogs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">هنوز هیچ مکالمه‌ای برای این پرونده ثبت نشده است.</p>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {callLogs.map((log, index) => (
                      <div
                        key={index}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-600 transition-all group"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-slate-400">{log.date}</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">{log.expert}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 font-medium">
                              {log.status}
                            </span>
                            {log.recallInterval && (
                              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40">
                                پیگیری: {log.recallInterval}
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 text-xs break-words">{log.result}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCallLog(index)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                          title="حذف این مورد از تاریخچه"
                          aria-label="حذف این مورد از تاریخچه"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation & Actions */}
        <div className="p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {profileUrl && (
              <a
                href={profileUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold"
              >
                <span>مشاهده پرونده در ادمین والکس</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end flex-wrap">
            {activeTab > 1 && (
              <button
                type="button"
                onClick={() => handleTabChange(Math.max(1, activeTab - 1))}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>بخش قبلی</span>
              </button>
            )}

            {activeTab < 4 && (
              <button
                type="button"
                onClick={() => handleTabChange(Math.min(4, activeTab + 1))}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>بخش بعدی</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}

            {activeTab === 4 && (
              <button
                type="button"
                onClick={handleSubmit}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{initialAccount ? "ذخیره تغییرات پرونده حقوقی" : "تأیید و ثبت نهایی پرونده"}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal پیش‌نمایش مدارک بارگذاری شده */}
      {previewDoc && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden" dir="rtl">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  پیش‌نمایش مدرک بارگذاری شده:
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate max-w-xs" dir="ltr">
                  {previewDoc.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-100 dark:bg-slate-950 min-h-[320px]">
              {previewDoc.type?.includes("pdf") ? (
                previewDoc.dataUrl ? (
                  <iframe
                    src={previewDoc.dataUrl}
                    className="w-full h-[65vh] rounded-xl border border-slate-300 dark:border-slate-700 bg-white"
                    title={previewDoc.name}
                  />
                ) : (
                  <div className="text-center p-8 space-y-3">
                    <FileText className="w-16 h-16 text-rose-500 mx-auto" />
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-200">سند PDF با موفقیت بارگذاری شده است</div>
                    <div className="text-xs text-slate-500 font-mono" dir="ltr">{previewDoc.name} ({previewDoc.size})</div>
                  </div>
                )
              ) : previewDoc.dataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.name}
                  className="max-h-[65vh] max-w-full rounded-xl object-contain shadow-md"
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <FileText className="w-16 h-16 text-blue-500 mx-auto" />
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-200">تصویر با موفقیت بارگذاری شده است</div>
                  <div className="text-xs text-slate-500 font-mono" dir="ltr">{previewDoc.name} ({previewDoc.size})</div>
                </div>
              )}
            </div>

            <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <span className="font-bold">فرمت: <span className="font-normal font-mono">{previewDoc.type?.includes("pdf") ? "PDF" : "JPEG / تصویر"}</span></span>
                <span>حجم: <span className="font-mono">{previewDoc.size}</span></span>
                <span>تاریخ بارگذاری: <span className="font-mono">{previewDoc.uploadDate}</span></span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-xl font-medium cursor-pointer transition-colors"
              >
                بستن پیش‌نمایش
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
