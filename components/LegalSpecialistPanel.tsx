"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import { 
  Search, 
  Plus, 
  Download, 
  Edit2, 
  Trash2, 
  Filter, 
  Calendar, 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  PhoneCall, 
  ExternalLink, 
  X,
  Sparkles,
  Layers,
  FileCheck2,
  Building2,
  ArrowRight,
  ShieldCheck,
  ChevronLeft,
  FileText,
  KeyRound,
  LogOut,
  User,
  Crown,
  Check
} from "lucide-react";
import { LegalAccount, StatusPhase, CallLog, consolidateLegalAccounts } from "@/lib/mockData";
import { isShamsiDateInPeriod, getTodayShamsiString, normalizePersianSearchText } from "@/lib/utils";
import { AuthUser } from "@/lib/auth";
import LegalRegistrationModal from "./LegalRegistrationModal";

interface LegalSpecialistPanelProps {
  accounts: LegalAccount[];
  onUpdateAccounts: (updated: LegalAccount[]) => void;
  onBackToLanding: () => void;
  onSwitchRole: (role: "landing" | "specialist" | "support" | "management" | "supervisor" | "client") => void;
  currentUser?: AuthUser | null;
  onOpenChangePassword?: () => void;
  onLogout?: () => void;
}

const EXPERTS = ["آیگین صدیق", "غزل خدائی", "اسما فاضلی", "امیرعلی حقیقت"];

export default function LegalSpecialistPanel({
  accounts,
  onUpdateAccounts,
  onBackToLanding,
  onSwitchRole,
  currentUser,
  onOpenChangePassword,
  onLogout,
}: LegalSpecialistPanelProps) {
  // Search and Filters
  const [search, setSearch] = useState("");
  const [filterExpert, setFilterExpert] = useState("");
  const [filterPhase, setFilterPhase] = useState<StatusPhase | "all">("all");
  const [filterTime, setFilterTime] = useState<"all" | "today" | "week" | "month" | "year">("all");
  const [filterCompletion, setFilterCompletion] = useState<"all" | "incomplete" | "complete">("all");
  const [sortBy, setSortBy] = useState<"date" | "company" | "status" | "completion">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Modal State for Unified Legal Registration & Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<LegalAccount | null>(null);

  const handleOpenCreateAccount = () => {
    setSelectedAccount(null);
    setIsModalOpen(true);
  };

  const handleOpenEditAccount = (acc: LegalAccount) => {
    setSelectedAccount(acc);
    setIsModalOpen(true);
  };

  // State for recently registered accounts in this session (automatically visible in table)
  const [recentlyRegisteredIds, setRecentlyRegisteredIds] = useState<string[]>([]);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [rejectionModalAccount, setRejectionModalAccount] = useState<LegalAccount | null>(null);

  // Quick Status & Call Update modal states
  const [quickUpdateAccount, setQuickUpdateAccount] = useState<LegalAccount | null>(null);
  const [quickStatus, setQuickStatus] = useState("");
  const [quickProwal, setQuickProwal] = useState("");
  const [quickPhase, setQuickPhase] = useState<StatusPhase>("initial");
  const [quickReason, setQuickReason] = useState("");
  const [quickCallResult, setQuickCallResult] = useState("");
  const [quickCallStatus, setQuickCallStatus] = useState("کاربر پاسخگو بود");
  const [quickRecall, setQuickRecall] = useState("");
  const [quickCallDate, setQuickCallDate] = useState("");

  const handleOpenQuickUpdate = (acc: LegalAccount) => {
    setQuickUpdateAccount(acc);
    setQuickStatus(acc.lastStatus || "در انتظار تکمیل توسط کاربر");
    setQuickProwal(acc.prowal || "");
    setQuickPhase(acc.phase || "initial");
    setQuickReason(acc.rejectionReason || "");
    setQuickCallResult("");
    setQuickCallStatus("کاربر پاسخگو بود");
    setQuickRecall("");
    setQuickCallDate(getTodayShamsiString() || "1405/03/04");
  };

  const handleSaveQuickUpdate = () => {
    if (!quickUpdateAccount) return;
    const currentExp = (currentUser?.fullName?.trim()) || quickUpdateAccount.expert || "آیگین صدیق";
    const today = getTodayShamsiString() || "1405/03/04";

    let updatedCallLogs = quickUpdateAccount.callLogs ? [...quickUpdateAccount.callLogs] : [];
    if (quickCallResult.trim()) {
      const newLog: CallLog = {
        date: quickCallDate || today,
        expert: currentExp,
        status: quickCallStatus,
        result: quickCallResult.trim(),
        recallInterval: quickRecall.trim() || undefined
      };
      updatedCallLogs = [newLog, ...updatedCallLogs];
    }

    const nowTime = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', hour12: false });
    const finalRejectionUpdatedAt = quickReason.trim()
      ? (quickUpdateAccount.rejectionReason !== quickReason.trim()
          ? `${today} - ${nowTime}`
          : (quickUpdateAccount.rejectionUpdatedAt || `${today} - ${nowTime}`))
      : undefined;

    const updatedAccount: LegalAccount = {
      ...quickUpdateAccount,
      lastStatus: quickStatus,
      prowal: quickProwal.trim(),
      phase: quickPhase,
      rejectionReason: quickReason.trim(),
      rejectionUpdatedAt: finalRejectionUpdatedAt,
      expert: currentExp,
      lastUpdatedBy: currentExp,
      lastUpdatedAt: today,
      callLogs: updatedCallLogs,
      date: quickUpdateAccount.date || today
    };

    handleSaveAccount(updatedAccount);
    setQuickUpdateAccount(null);
  };

  // Save Account (Guarantees Company Name Uniqueness, In-Place Updates & Logged-in Expert Attribution)
  const handleSaveAccount = (account: LegalAccount) => {
    const activeExpert = (currentUser?.fullName?.trim()) || account.expert || "آیگین صدیق";
    const today = getTodayShamsiString() || "1405/03/04";
    const finalAccount: LegalAccount = {
      ...account,
      expert: activeExpert,
      lastUpdatedBy: activeExpert,
      lastUpdatedAt: today
    };

    const normNewCompany = normalizePersianSearchText(finalAccount.companyName);
    const cleanNatId = (finalAccount.nationalId || "").replace(/\D/g, "");

    // Match existing account by id, or by normalized company name, or by 11-digit national ID
    let existingIndex = accounts.findIndex(x => x.id === finalAccount.id);

    if (existingIndex === -1 && normNewCompany && normNewCompany !== "نام شرکت") {
      existingIndex = accounts.findIndex(x => {
        const normExisting = normalizePersianSearchText(x.companyName);
        if (normExisting && normExisting === normNewCompany) return true;
        const existingNat = (x.nationalId || "").replace(/\D/g, "");
        if (cleanNatId && cleanNatId.length === 11 && existingNat === cleanNatId) return true;
        return false;
      });
    }

    let updatedList = [...accounts];

    if (existingIndex !== -1) {
      // In-place UPDATE of the existing company record (never duplicate rows!)
      const prev = updatedList[existingIndex];

      // Merge call logs intelligently so previous follow-up history is preserved and new logs are added
      const existingLogs = prev.callLogs || [];
      const newLogs = finalAccount.callLogs || [];
      const mergedLogs = [...newLogs];
      for (const oldLog of existingLogs) {
        const alreadyExists = mergedLogs.some(
          l => l.date === oldLog.date && l.expert === oldLog.expert && l.result === oldLog.result
        );
        if (!alreadyExists) {
          mergedLogs.push(oldLog);
        }
      }

      const mergedAccount: LegalAccount = {
        ...prev,
        ...finalAccount,
        id: prev.id, // maintain master ID
        companyName: finalAccount.companyName || prev.companyName,
        lastStatus: finalAccount.lastStatus || prev.lastStatus,
        phase: finalAccount.phase || prev.phase,
        rejectionReason: finalAccount.rejectionReason ?? prev.rejectionReason,
        rejectionUpdatedAt: finalAccount.rejectionUpdatedAt ?? prev.rejectionUpdatedAt,
        expert: activeExpert, // Automatically recorded under logged-in expert
        lastUpdatedBy: activeExpert,
        lastUpdatedAt: today,
        date: finalAccount.date || prev.date,
        callLogs: mergedLogs,
        profileUrl: finalAccount.profileUrl || prev.profileUrl,
        nationalId: finalAccount.nationalId || prev.nationalId,
        registrationNumber: finalAccount.registrationNumber || prev.registrationNumber,
        companyPhone: finalAccount.companyPhone || prev.companyPhone,
        companyAddress: finalAccount.companyAddress || prev.companyAddress,
        postalCode: finalAccount.postalCode || prev.postalCode,
        signers: finalAccount.signers || prev.signers,
        signatories: (finalAccount.signatories && finalAccount.signatories.length > 0) ? finalAccount.signatories : prev.signatories,
        prowal: finalAccount.prowal || prev.prowal,
      };

      updatedList[existingIndex] = mergedAccount;
      setRecentlyRegisteredIds(prevIds => [mergedAccount.id, ...prevIds.filter(id => id !== mergedAccount.id)]);
      const searchTarget = mergedAccount.companyName || mergedAccount.id;
      if (searchTarget) setSearch(searchTarget);
      setSaveToast(`اطلاعات و وضعیت پرونده شرکت «${mergedAccount.companyName}» با موفقیت به نام کارشناس «${activeExpert}» به‌روزرسانی شد.`);
    } else {
      updatedList = [finalAccount, ...updatedList];
      setRecentlyRegisteredIds(prevIds => [finalAccount.id, ...prevIds.filter(id => id !== finalAccount.id)]);
      const searchTarget = finalAccount.companyName || finalAccount.id;
      if (searchTarget) setSearch(searchTarget);
      setSaveToast(`پرونده شرکت «${finalAccount.companyName || "حقوقی"}» با موفقیت به نام کارشناس «${activeExpert}» ثبت شد.`);
    }

    const consolidated = consolidateLegalAccounts(updatedList);
    onUpdateAccounts(consolidated);

    setTimeout(() => {
      setSaveToast(null);
    }, 5000);
  };

  // Delete Account modal state & toast
  const [accountToDelete, setAccountToDelete] = useState<LegalAccount | null>(null);
  const [deleteToast, setDeleteToast] = useState<string | null>(null);

  // In Legal Specialist Panel, deletion is fully active for legal specialists
  const isLegalSpecialist = !currentUser || currentUser.role === "specialist";

  const handlePromptDeleteAccount = (acc: LegalAccount) => {
    setAccountToDelete(acc);
  };

  const handleConfirmDelete = () => {
    if (!accountToDelete) return;
    const targetId = accountToDelete.id;
    const companyName = accountToDelete.companyName || "پرونده حقوقی";
    const updated = accounts.filter(x => x.id !== targetId);
    onUpdateAccounts(updated);
    setAccountToDelete(null);
    setDeleteToast(`پرونده «${companyName}» با موفقیت حذف گردید.`);
    setTimeout(() => {
      setDeleteToast(null);
    }, 4000);
  };

  // Export to Excel-compatible CSV
  const handleExportCSV = () => {
    const headers = [
      "تاریخ ثبت نام در والکس",
      "شناسه کاربری (UID)",
      "نام شرکت",
      "شناسه ملی",
      "نوع شرکت",
      "کارشناس مسئول",
      "آخرین وضعیت",
      "نام نماینده / ادمین",
      "صاحبین امضا",
      "درصد تکمیل فرم حقوقی",
      "تلفن شرکت",
      "شماره شبا حقوقی",
      "استعلام روزنامه رسمی",
      "پرووال",
      "دلیل عدم تایید یا توضیحات",
      "تعداد تماس‌های ثبت‌شده"
    ];

    const rows = accounts.map(acc => [
      acc.date,
      acc.id,
      acc.companyName,
      acc.nationalId || "",
      acc.companyType || "",
      acc.expert,
      acc.lastStatus,
      acc.adminName,
      acc.signers,
      `${acc.formCompletionPercentage || 0}%`,
      acc.companyPhone || "",
      acc.iban || "",
      acc.gazetteVerified ? "تایید شده" : "در انتظار",
      acc.prowal,
      acc.rejectionReason,
      acc.callLogs?.length || 0
    ]);

    let csvContent = "\uFEFF";
    csvContent += headers.join(",") + "\n";
    rows.forEach(row => {
      const sanitized = row.map(v => {
        const str = String(v ?? "").replace(/"/g, '""');
        return str.includes(",") || str.includes("\n") ? `"${str}"` : str;
      });
      csvContent += sanitized.join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Wallex-Legal-Accounts-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtering and Sorting (Displays all previous and newly registered accounts, with real-time search & filters)
  const filteredAccounts = useMemo(() => {
    const rawTrimmed = (search || "").trim();
    const today = getTodayShamsiString();
    const normQ = rawTrimmed ? normalizePersianSearchText(rawTrimmed) : "";
    const searchTerms = normQ ? normQ.split(/\s+/).filter(Boolean) : [];
    const extractedDigits = rawTrimmed.match(/\d+/g)?.join("") || "";
    const cleanQuery = rawTrimmed.toLowerCase();

    return accounts.filter(acc => {
      if (rawTrimmed) {
        const accId = (acc.id || "").toLowerCase();
        const accLink = (acc.profileUrl || "").toLowerCase();
        const accNat = (acc.nationalId || "");
        const accCompany = normalizePersianSearchText(acc.companyName || "");

        const matchesLink = accLink.includes(cleanQuery) || cleanQuery.includes(accLink);
        const matchesCompany = accCompany.includes(normQ);
        const matchesId = accId === cleanQuery || accId.includes(cleanQuery) || (extractedDigits.length >= 2 && accId.includes(extractedDigits));
        const matchesNat = accNat.includes(cleanQuery) || (extractedDigits.length >= 4 && accNat.includes(extractedDigits));

        const searchableRaw = [
          acc.id,
          acc.profileUrl,
          acc.companyName,
          acc.nationalId,
          acc.adminName,
          acc.expert,
          acc.lastStatus,
          acc.signers,
          acc.prowal,
          acc.registrationNumber,
          acc.companyPhone,
          acc.date
        ].filter(Boolean).join(" ");
        const normalizedRecord = normalizePersianSearchText(searchableRaw);
        const matchesAllTerms = searchTerms.length > 0 && searchTerms.every(term => normalizedRecord.includes(term));

        const matchesSearch = matchesLink || matchesCompany || matchesId || matchesNat || matchesAllTerms;
        if (!matchesSearch) return false;
      }

      const matchesExpert = filterExpert === "" || acc.expert === filterExpert;
      const matchesPhase = filterPhase === "all" || acc.phase === filterPhase;
      const matchesTime = isShamsiDateInPeriod(acc.date, filterTime, today);

      let matchesCompletion = true;
      const comp = acc.formCompletionPercentage || 0;
      if (filterCompletion === "incomplete") {
        matchesCompletion = comp < 70;
      } else if (filterCompletion === "complete") {
        matchesCompletion = comp >= 70;
      }

      return matchesExpert && matchesPhase && matchesTime && matchesCompletion;
    }).sort((a, b) => {
      // Prioritize recently registered accounts at top
      const aRecent = recentlyRegisteredIds.includes(a.id);
      const bRecent = recentlyRegisteredIds.includes(b.id);
      if (aRecent && !bRecent) return -1;
      if (!aRecent && bRecent) return 1;

      let comparison = 0;
      if (sortBy === "date") {
        comparison = a.date.localeCompare(b.date);
      } else if (sortBy === "company") {
        comparison = (a.companyName || "").localeCompare(b.companyName || "");
      } else if (sortBy === "status") {
        comparison = a.phase.localeCompare(b.phase);
      } else if (sortBy === "completion") {
        comparison = (a.formCompletionPercentage || 0) - (b.formCompletionPercentage || 0);
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [accounts, search, filterExpert, filterPhase, filterTime, filterCompletion, sortBy, sortOrder, recentlyRegisteredIds]);

  // Statistics
  const stats = useMemo(() => {
    const total = accounts.length;
    const initialCount = accounts.filter(x => x.phase === "initial").length;
    const processingCount = accounts.filter(x => x.phase === "processing").length;
    const approvedCount = accounts.filter(x => x.phase === "approved").length;
    const needsFormCompletion = accounts.filter(x => (x.formCompletionPercentage || 0) < 60).length;

    return {
      total,
      initialCount,
      processingCount,
      approvedCount,
      needsFormCompletion,
      initialPct: total ? Math.round((initialCount / total) * 100) : 0,
      approvedPct: total ? Math.round((approvedCount / total) * 100) : 0,
    };
  }, [accounts]);

  return (
    <div className="space-y-6">
      {/* Role Navigation & Top Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 px-2.5 rounded-xl flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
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
            <h1 className="text-sm font-black text-slate-900 dark:text-white">
              سامانه احراز هویت حقوقی والکس
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
          {currentUser && (
            <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/60 rounded-xl px-3 py-1.5 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                {currentUser.fullName}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                ({currentUser.displayUsername || currentUser.username})
              </span>
            </div>
          )}

          {onOpenChangePassword && (
            <button
              onClick={onOpenChangePassword}
              className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="تغییر رمز عبور ورود"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>تغییر رمز عبور</span>
            </button>
          )}

          {onLogout && (
            <button
              onClick={onLogout}
              className="px-3 py-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-900/40 rounded-xl transition-colors cursor-pointer text-xs font-bold flex items-center gap-1"
              title="خروج از حساب کاربری"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Workflow Callout: Unified Registration & Management Form */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white rounded-2xl p-6 shadow-lg shadow-indigo-500/10 flex flex-col sm:flex-row items-center justify-between gap-5 relative overflow-hidden group">
        <div className="absolute top-0 right-0 -mr-10 -mt-10 w-40 h-40 bg-white/10 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
        <div className="relative z-10 text-center sm:text-right">
          <h3 className="text-xl font-black">ثبت و مدیریت پرونده‌های حقوقی</h3>
        </div>

        <div className="relative z-10 w-full sm:w-auto shrink-0">
          <button
            onClick={handleOpenCreateAccount}
            className="w-full sm:w-auto py-3 px-5 bg-white text-blue-900 hover:bg-blue-50 font-extrabold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-blue-700" />
            <span>ثبت و ویرایش پرونده حقوقی</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-blue-50/70 dark:bg-blue-950/30 p-4 rounded-xl border border-blue-200/80 dark:border-blue-900/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-blue-700/80 dark:text-blue-300/80 font-medium">کل پرونده‌های ثبت شده</p>
            <p className="text-xl font-extrabold text-blue-700 dark:text-blue-300 mt-0.5">{stats.total}</p>
          </div>
          <Building2 className="w-7 h-7 text-blue-500/50" />
        </div>

        <div className="bg-purple-50/70 dark:bg-purple-950/30 p-4 rounded-xl border border-purple-200/80 dark:border-purple-900/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-purple-700/80 dark:text-purple-300/80 font-medium">در مرحله تایید و پیگیری</p>
            <p className="text-xl font-extrabold text-purple-600 dark:text-purple-400 mt-0.5">{stats.processingCount}</p>
          </div>
          <Clock className="w-7 h-7 text-purple-500/50" />
        </div>

        <div className="bg-emerald-50/70 dark:bg-emerald-950/30 p-4 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-700/80 dark:text-emerald-300/80 font-medium">تایید نهایی شده (سبز)</p>
            <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">{stats.approvedCount}</p>
          </div>
          <CheckCircle2 className="w-7 h-7 text-emerald-500/50" />
        </div>
      </div>

      {/* Filter and Search Bar Card */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Live Search */}
        <div className="relative w-full lg:w-96 flex-shrink-0">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 w-4.5 h-4.5 pointer-events-none" />
          <input
            type="text"
            dir="rtl"
            placeholder="جستجوی لینک کاربر یا نام شرکت"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pr-9 pl-9 h-11 bg-slate-50 dark:bg-slate-850 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-850 dark:text-slate-100 placeholder-slate-400 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-xl text-sm text-right placeholder:text-right focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="پاک کردن جستجو"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start lg:justify-end">
          {/* Expert Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 px-3 h-11 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
            <Users className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <select
              value={filterExpert}
              onChange={e => setFilterExpert(e.target.value)}
              className="bg-transparent text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none cursor-pointer h-full"
            >
              <option value="">همه کارشناسان</option>
              {EXPERTS.map(exp => (
                <option key={exp} value={exp}>{exp}</option>
              ))}
            </select>
          </div>

          {/* Phase Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 px-3 h-11 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
            <Filter className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <select
              value={filterPhase}
              onChange={e => setFilterPhase(e.target.value as StatusPhase | "all")}
              className="bg-transparent text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none cursor-pointer h-full"
            >
              <option value="all">همه مراحل پیشرفت</option>
              <option value="initial">اطلاعات اولیه / پیش‌نویس</option>
              <option value="processing">نزدیک تایید / پیگیری</option>
              <option value="approved">تایید نهایی شده (سطح ۲)</option>
            </select>
          </div>

          {/* Time Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 px-3 h-11 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
            <Calendar className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <select
              value={filterTime}
              onChange={e => setFilterTime(e.target.value as "all" | "today" | "week" | "month" | "year")}
              className="bg-transparent text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none cursor-pointer h-full"
            >
              <option value="all">همه زمان‌ها</option>
              <option value="today">امروز</option>
              <option value="week">هفته جاری</option>
              <option value="month">ماه جاری</option>
              <option value="year">سال جاری</option>
            </select>
          </div>

          {/* Export Button */}
          <button
            onClick={handleExportCSV}
            className="h-11 px-3.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            title="خروجی فایل اکسل"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">خروجی اکسل</span>
          </button>

          {/* Reset Filters */}
          {(search || filterExpert || filterPhase !== "all" || filterTime !== "all" || filterCompletion !== "all") && (
            <button
              onClick={() => {
                setSearch("");
                setFilterExpert("");
                setFilterPhase("all");
                setFilterTime("all");
                setFilterCompletion("all");
              }}
              className="text-xs text-red-600 hover:text-red-700 font-bold flex items-center gap-1 cursor-pointer h-11 px-2"
            >
              <X className="w-3.5 h-3.5" />
              <span>پاک‌سازی</span>
            </button>
          )}
        </div>
      </div>

      {/* Success notification for newly registered legal account */}
      {saveToast && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2 shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{saveToast}</span>
          </div>
          <button
            onClick={() => setSaveToast(null)}
            className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg text-emerald-600 dark:text-emerald-400 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Records Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full text-right border-collapse text-slate-800 dark:text-slate-200">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-850 text-slate-500 dark:text-slate-400 text-xs font-bold border-b border-slate-200 dark:border-slate-800">
                <th className="px-5 py-3.5">نام شرکت</th>
                <th className="px-4 py-3.5">آخرین وضعیت و پیگیری</th>
                <th className="px-4 py-3.5">کارشناس مسئول</th>
                <th className="px-4 py-3.5">تاریخ ثبت نام در والکس</th>
                <th className="px-4 py-3.5 text-left">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                    <p className="text-sm font-semibold">
                      {search ? `پرونده‌ای با عبارت «${search}» یافت نشد.` : "هیچ پرونده‌ای با فیلترهای انتخابی یافت نشد."}
                    </p>
                    <div className="flex items-center justify-center gap-2 mt-3 flex-wrap">
                      {search ? (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>پاک کردن جستجو</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setFilterExpert("");
                            setFilterPhase("all");
                            setFilterTime("all");
                            setFilterCompletion("all");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>بازنشانی فیلترها</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                <AnimatePresence mode="popLayout">
                  {filteredAccounts.map(acc => {
                    let cardBg = "bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80";
                    let sideBorder = "border-r-4 border-r-slate-300 dark:border-r-slate-700";
                    let badgeColor = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300";

                    if (acc.phase === "approved") {
                      cardBg = "bg-emerald-50/30 dark:bg-emerald-950/10 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/20";
                      sideBorder = "border-r-4 border-r-emerald-500";
                      badgeColor = "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300";
                    } else if (acc.phase === "processing") {
                      cardBg = "bg-purple-50/20 dark:bg-purple-950/10 hover:bg-purple-50/50 dark:hover:bg-purple-950/20";
                      sideBorder = "border-r-4 border-r-purple-500";
                      badgeColor = "bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300";
                    }

                    return (
                      <motion.tr
                        key={acc.id}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className={`border-b dark:border-slate-800 last:border-none transition-colors ${cardBg} ${sideBorder}`}
                      >
                        {/* Company & National ID */}
                        <td className="px-5 py-3.5">
                          <div className="space-y-1">
                            <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                              <span>{acc.companyName || "نام شرکت"}</span>
                              {acc.prowal && (
                                <span className="text-[10px] bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-mono px-1.5 py-0.5 rounded font-bold">
                                  پرووال: {acc.prowal}
                                </span>
                              )}
                            </div>
                            {acc.nationalId && (
                              <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                  شناسه ملی: {acc.nationalId}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Last Status & Latest Follow-up Note */}
                        <td className="px-4 py-3.5">
                          <div className="space-y-1">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${badgeColor}`}>
                              {acc.lastStatus}
                            </span>
                            {acc.rejectionReason && (() => {
                              const isLong = acc.rejectionReason.length > 25;
                              const previewText = isLong
                                ? acc.rejectionReason.slice(0, 24).trim() + "..."
                                : acc.rejectionReason;
                              return (
                                <div className="flex items-center gap-1.5 text-xs text-rose-700 dark:text-rose-400 flex-wrap">
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                  <span className="font-semibold">
                                    علت رد: {previewText}
                                  </span>
                                  {isLong && (
                                    <button
                                      type="button"
                                      onClick={() => setRejectionModalAccount(acc)}
                                      className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-[10px] font-bold cursor-pointer transition-colors shrink-0"
                                      title="مشاهده متن کامل علت نقص در پنجره"
                                    >
                                      بیشتر
                                    </button>
                                  )}
                                  {acc.rejectionUpdatedAt && (
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 mr-1.5 font-mono">
                                      ({acc.rejectionUpdatedAt})
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                            {acc.callLogs && acc.callLogs.length > 0 && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 px-2 py-0.5 rounded border border-slate-200/60 dark:border-slate-800 max-w-[260px]" title={`${acc.callLogs[0].status}: ${acc.callLogs[0].result} (${acc.callLogs[0].date})`}>
                                <PhoneCall className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="truncate">
                                  {acc.callLogs[0].result || acc.callLogs[0].status}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                  {acc.callLogs[0].date}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Expert */}
                        <td className="px-4 py-3.5 font-medium text-xs text-slate-700 dark:text-slate-300">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                              <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span>{acc.expert}</span>
                            </div>
                            {acc.lastUpdatedBy && acc.lastUpdatedBy !== acc.expert && (
                              <div className="text-[10px] text-slate-400">
                                آخرین ویرایش: {acc.lastUpdatedBy}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Date */}
                        <td className="px-4 py-3.5 text-xs text-slate-500 font-mono">
                          {acc.date}
                        </td>

                        {/* Operations */}
                        <td className="px-4 py-3.5 text-left">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenQuickUpdate(acc)}
                              className="px-2.5 py-1.5 text-emerald-700 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold shrink-0"
                              title="ثبت سریع تماس، پیگیری و به‌روزرسانی وضعیت روی پرونده همین شرکت"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span>ثبت تماس و وضعیت</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditAccount(acc)}
                              className="px-2.5 py-1.5 text-blue-700 dark:text-blue-300 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold shrink-0"
                              title="ویرایش و تکمیل پرونده حقوقی"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>ویرایش</span>
                            </button>
                            {isLegalSpecialist ? (
                              <button
                                type="button"
                                onClick={() => handlePromptDeleteAccount(acc)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer flex items-center justify-center active:scale-90"
                                title="حذف پرونده (دسترسی اختصاصی کارشناس حقوقی)"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="p-1.5 text-slate-300 dark:text-slate-700 rounded-lg cursor-not-allowed opacity-35 flex items-center justify-center"
                                title="دسترسی غیرفعال: حذف رکوردها فقط برای کارشناسان حقوقی فعال است"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legal Registration & Edit Unified Modal */}
      <LegalRegistrationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveAccount}
        initialAccount={selectedAccount}
        existingAccounts={accounts}
        experts={EXPERTS}
        currentUser={currentUser}
      />

      {/* Quick Status & Follow-up Call Update Modal (Updates company in-place without duplicate rows) */}
      <AnimatePresence>
        {quickUpdateAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-right"
              dir="rtl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      ثبت تماس و به‌روزرسانی وضعیت شرکت
                    </h3>
                    <p className="text-xs text-slate-500 font-bold">
                      {quickUpdateAccount.companyName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickUpdateAccount(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Notice */}
              <div className="p-2.5 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>تغییرات وضعیت بر روی پرونده همین شرکت ثبت و آپدیت می‌شود.</span>
                </div>
                {currentUser?.fullName && (
                  <span className="font-bold bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded text-[11px] text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-700">
                    ثبت به نام: {currentUser.fullName}
                  </span>
                )}
              </div>

              {/* Status & Phase Section */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      آخرین وضعیت شرکت *
                    </label>
                    <select
                      value={quickStatus}
                      onChange={e => setQuickStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="در پرروال ثبت شد">در پرروال ثبت شد</option>
                      <option value="برگشت از پرووال">برگشت از پرووال</option>
                      <option value="ارسال ایمیل برای کاربر">ارسال ایمیل برای کاربر</option>
                      <option value="سطح2-ارسال برای خانم اسدی">سطح2-ارسال برای خانم اسدی</option>
                      <option value="ارسال قرارداد نهایی برای کاربر">ارسال قرارداد نهایی برای کاربر</option>
                      <option value="در انتظار تکمیل توسط کاربر">در انتظار تکمیل توسط کاربر</option>
                      <option value="سطح2-نیاز به ارسال مجدد قرارداد با وضوح بالا">سطح2-نیاز به ارسال مجدد قرارداد با وضوح بالا</option>
                      <option value="انصراف از ثبت نام">انصراف از ثبت نام</option>
                      <option value="تایید نهایی (سطح پیشرفته)">تایید نهایی (سطح پیشرفته)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>شماره ثبت پرووال</span>
                    </label>
                    <input
                      type="text"
                      value={quickProwal}
                      onChange={e => setQuickProwal(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-right focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickPhase("initial")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer text-center ${quickPhase === "initial" ? "bg-slate-100 dark:bg-slate-800 border-slate-400 text-slate-800 dark:text-slate-200 ring-2 ring-slate-400/30" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}
                  >
                    اطلاعات اولیه
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPhase("processing")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer text-center ${quickPhase === "processing" ? "bg-purple-50 dark:bg-purple-950/40 border-purple-400 text-purple-800 dark:text-purple-300 ring-2 ring-purple-400/30" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}
                  >
                    پیگیری و ارسال
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPhase("approved")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer text-center ${quickPhase === "approved" ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-400/30" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}
                  >
                    تایید نهایی
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    دلیل عدم تایید / توضیحات تکمیلی
                  </label>
                  <textarea
                    rows={2}
                    value={quickReason}
                    onChange={e => setQuickReason(e.target.value)}
                    placeholder="توضیحات پرونده، نقص مدارک یا نیازمندی‌ها..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>
              </div>

              {/* Call Log Entry */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <PhoneCall className="w-3.5 h-3.5 text-blue-600" />
                  <span>ثبت تماس خروجی جدید (اختیاری)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      وضعیت تماس
                    </label>
                    <select
                      value={quickCallStatus}
                      onChange={e => setQuickCallStatus(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="کاربر پاسخگو بود">کاربر پاسخگو بود</option>
                      <option value="عدم پاسخگویی تماس">عدم پاسخگویی تماس</option>
                      <option value="دسترس نبودن / خاموش">دسترس نبودن / خاموش</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      نتیجه تماس
                    </label>
                    <select
                      value={quickCallResult}
                      onChange={e => setQuickCallResult(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="">بدون ثبت تماس جدید</option>
                      <option value="پروفایل تکمیل می‌نماید">پروفایل تکمیل می‌نماید</option>
                      <option value="درخواست تماس مجدد در زمانی دیگر">درخواست تماس مجدد در زمانی دیگر</option>
                      <option value="انصراف از فعالیت در حوزه ارزدیجیتال">انصراف از فعالیت در حوزه ارزدیجیتال</option>
                      <option value="تماس بی‌پاسخ">تماس بی‌پاسخ</option>
                      <option value="خاموش / عدم دسترسی">خاموش / عدم دسترسی</option>
                      <option value="مدارک و قرارداد در حال ارسال است">مدارک و قرارداد در حال ارسال است</option>
                    </select>
                  </div>
                </div>

                {quickCallResult && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      اعلام بازه زمانی برای تماس مجدد
                    </label>
                    <input
                      type="text"
                      value={quickRecall}
                      onChange={e => setQuickRecall(e.target.value)}
                      placeholder="مثال: ۱۰ الی ۱۳ یا هفته آینده"
                      className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>

              {/* Recent Call History */}
              {quickUpdateAccount.callLogs && quickUpdateAccount.callLogs.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-bold text-slate-500 mb-1.5">
                    سوابق تماس‌های قبلی ({quickUpdateAccount.callLogs.length} تماس):
                  </p>
                  <div className="max-h-24 overflow-y-auto space-y-1 text-[11px]">
                    {quickUpdateAccount.callLogs.slice(0, 3).map((log, idx) => (
                      <div key={idx} className="p-1.5 bg-slate-50 dark:bg-slate-850 rounded-lg flex items-center justify-between text-slate-600 dark:text-slate-400">
                        <span className="truncate max-w-[280px]">
                          {log.result || log.status} ({log.expert || "کارشناس"})
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">{log.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleSaveQuickUpdate}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-md"
                >
                  <Check className="w-4 h-4" />
                  <span>ذخیره و به‌روزرسانی پرونده شرکت</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickUpdateAccount(null)}
                  className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* In-App Delete Confirmation Modal (Bypasses sandboxed iframe confirm dialog blocks) */}
      <AnimatePresence>
        {accountToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-right"
              dir="rtl"
            >
              <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-2 shadow-inner">
                <Trash2 className="w-6 h-6" />
              </div>

              <div className="text-center space-y-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  آیا از حذف این پرونده اطمینان دارید؟
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  پرونده شرکت <strong className="text-slate-900 dark:text-white">«{accountToDelete.companyName || "بدون نام"}»</strong> با شناسه کاربری <span className="font-mono text-blue-600 dark:text-blue-400">{accountToDelete.id}</span> و شناسه ملی <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{accountToDelete.nationalId || "ثبت‌نشده"}</span> به‌طور کامل از سامانه حذف خواهد شد.
                </p>
                <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>توجه: این اقدام غیرقابل بازگشت است.</span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-red-600/20"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>بله، حذف پرونده</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountToDelete(null)}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Success Toast Notification */}
      <AnimatePresence>
        {deleteToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-6 z-50 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-bold border border-slate-700 dark:border-slate-300"
            dir="rtl"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 flex-shrink-0" />
            <span>{deleteToast}</span>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Rejection Details Modal ("پنجره مشاهده کامل علت عدم تایید مدارک") */}
      {rejectionModalAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 text-right"
            dir="rtl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-inner">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    علت عدم تایید مدارک
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">
                    {rejectionModalAccount.companyName}
                    {rejectionModalAccount.nationalId && (
                      <span className="font-mono text-[11px] mr-1.5 opacity-80" dir="ltr">({rejectionModalAccount.nationalId})</span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectionModalAccount(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                title="بستن پنجره"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-3">
              <div className="p-4 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-2xl">
                <span className="text-[11px] font-bold text-rose-800 dark:text-rose-300 block mb-1.5">
                  متن کامل توضیحات و نواقص ثبت‌شده:
                </span>
                <p className="text-xs sm:text-sm font-semibold text-rose-950 dark:text-rose-100 leading-relaxed whitespace-pre-wrap break-words">
                  {rejectionModalAccount.rejectionReason}
                </p>
              </div>

              {/* Meta details: Date, Expert */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-0.5">کارشناس حقوقی مسئول:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{rejectionModalAccount.expert}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-0.5">تاریخ و ساعت ثبت نقص:</span>
                  <span className="font-bold font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                    {rejectionModalAccount.rejectionUpdatedAt || rejectionModalAccount.date}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setRejectionModalAccount(null)}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
