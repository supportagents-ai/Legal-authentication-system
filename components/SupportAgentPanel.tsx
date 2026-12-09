"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { 
  Search, 
  Building2, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  Copy, 
  Check, 
  MessageSquare, 
  PhoneCall, 
  ArrowRight, 
  FileText, 
  ShieldAlert, 
  Users, 
  CreditCard, 
  Sparkles,
  ExternalLink,
  HelpCircle,
  KeyRound,
  LogOut,
  Eye,
  X,
  FileCheck2,
  Calendar,
  AlertTriangle,
  Info,
  RotateCcw,
  Crown,
  User
} from "lucide-react";
import { LegalAccount } from "@/lib/mockData";
import { parseRejectionItems, normalizePersianSearchText } from "@/lib/utils";
import { AuthUser } from "@/lib/auth";

interface SupportAgentPanelProps {
  accounts: LegalAccount[];
  onBackToLanding: () => void;
  onSwitchRole: (role: "landing" | "specialist" | "support" | "management" | "supervisor" | "client") => void;
  currentUser?: AuthUser | null;
  onOpenChangePassword?: () => void;
  onLogout?: () => void;
}

export default function SupportAgentPanel({
  accounts,
  onBackToLanding,
  onSwitchRole,
  currentUser,
  onOpenChangePassword,
  onLogout,
}: SupportAgentPanelProps) {
  const [nationalIdInput, setNationalIdInput] = useState("");
  const [searchedId, setSearchedId] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  // Selected account for full status inspection modal
  const [detailModalAccount, setDetailModalAccount] = useState<LegalAccount | null>(null);

  // Normalize Persian and Arabic digits to standard digits
  const normalizeDigits = (str: string) => {
    return (str || "")
      .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d).toString())
      .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString())
      .trim();
  };

  // Find matching accounts based on company name, admin link (profileUrl), national ID, or UID
  const matchingAccounts = useMemo(() => {
    if (!searchedId) return [];
    const textQuery = searchedId.toLowerCase().trim().replace(/\/+$/, "");
    const normQuery = normalizePersianSearchText(searchedId);
    const searchTerms = normQuery ? normQuery.split(/\s+/).filter(Boolean) : [];
    const rawClean = normalizeDigits(searchedId).replace(/\D/g, "");

    return accounts.filter(acc => {
      const accNat = normalizeDigits(acc.nationalId || "").replace(/\D/g, "");
      const accUid = normalizeDigits(acc.id || "").replace(/\D/g, "");
      const accLink = (acc.profileUrl || "").toLowerCase().trim().replace(/\/+$/, "");
      const accCompany = normalizePersianSearchText(acc.companyName || "");

      const matchesLink = Boolean(accLink) && (
        accLink.includes(textQuery) ||
        textQuery.includes(accLink) ||
        (rawClean.length >= 4 && accLink.includes(rawClean))
      );
      const matchesCompany = Boolean(accCompany) && (
        accCompany.includes(normQuery) ||
        (searchTerms.length > 0 && searchTerms.every(term => accCompany.includes(term)))
      );
      const matchesNat = Boolean(accNat) && rawClean.length >= 3 && (
        accNat === rawClean || accNat.includes(rawClean)
      );
      const matchesUid = Boolean(accUid) && Boolean(rawClean) && accUid === rawClean;

      return matchesLink || matchesCompany || matchesNat || matchesUid;
    });
  }, [accounts, searchedId]);

  const matchedAccount = useMemo(() => {
    if (matchingAccounts.length === 0) return null;
    if (selectedAccountId) {
      const found = matchingAccounts.find(a => a.id === selectedAccountId);
      if (found) return found;
    }
    return matchingAccounts[0];
  }, [matchingAccounts, selectedAccountId]);

  const handleSearch = (customQuery?: string) => {
    const query = customQuery !== undefined ? customQuery : nationalIdInput;
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchedId(trimmed);
    setSelectedAccountId(null);
    setHasSearched(true);
    setCopied(false);
  };

  const handleClearSearch = () => {
    setNationalIdInput("");
    setSearchedId("");
    setSelectedAccountId(null);
    setHasSearched(false);
    setCopied(false);
  };

  // Generate polite support script to send to user in live chat
  const generateChatScript = (acc: LegalAccount) => {
    const company = acc.companyName || "شخص حقوقی";
    if (acc.phase === "approved") {
      return `کاربر گرامی والکس، با سلام. پرونده احراز هویت شرکت «${company}» با شناسه ملی ${acc.nationalId} در سامانه والکس با موفقیت تایید نهایی گردیده است و دسترسی معاملات و واریز/برداشت شرکتی برای شما فعال می‌باشد.`;
    }

    if (acc.rejectionReason) {
      const items = parseRejectionItems(acc.rejectionReason);
      const formattedReason = items.length > 1
        ? items.map((item, idx) => `${idx + 1}) ${item}`).join(" - ")
        : (items[0] || acc.rejectionReason);
      return `کاربر گرامی والکس، با سلام. وضعیت پرونده حقوقی شرکت «${company}» توسط کارشناس حقوقی بررسی گردیده است. طبق یادداشت کارشناس: «${formattedReason}». خواهشمند است نسبت به رفع این موارد و ارسال مجدد مدارک اصلاح‌شده اقدام فرمایید تا فرآیند فعال‌سازی حساب تکمیل گردد.`;
    }

    return `کاربر گرامی والکس، با سلام. پرونده حقوقی شرکت «${company}» در وضعیت «${acc.lastStatus}» قرار دارد و توسط کارشناس حقوقی (${acc.expert}) در حال بررسی و تکمیل است. نتیجه بررسی به زودی از طریق پیامک به اطلاع شما خواهد رسید.`;
  };

  const parseRejectionTimestamp = (acc: LegalAccount) => {
    if (acc.rejectionUpdatedAt) {
      const parts = acc.rejectionUpdatedAt.split(" - ");
      const date = parts[0]?.trim() || acc.date || "1405/03/04";
      const time = parts[1]?.trim() || "11:30";
      return { date, time, raw: acc.rejectionUpdatedAt };
    }
    return {
      date: acc.date || "1405/03/04",
      time: "11:30",
      raw: `${acc.date || "1405/03/04"} - 11:30`
    };
  };

  const handleCopyScript = (script: string) => {
    navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Role Navigation */}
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
            <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800/60 rounded-xl px-3 py-1.5 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                {currentUser.fullName}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                ({currentUser.displayUsername || currentUser.username})
              </span>
            </div>
          )}

          {currentUser?.canChangePassword !== false && onOpenChangePassword && (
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

      {/* Main Support Agent Lookup Card */}
      <div className="bg-gradient-to-b from-white to-slate-50/70 dark:from-slate-900 dark:to-slate-900/60 border-2 border-amber-300/80 dark:border-amber-700/60 rounded-3xl p-6 sm:p-8 shadow-md">
        <div className="max-w-3xl mx-auto space-y-4 text-center">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              استعلام وضعیت حساب حقوقی شرکت
            </h2>
          </div>

          {/* Prominent Search Input Box */}
          <div className="flex flex-col sm:flex-row items-center gap-2 max-w-2xl mx-auto pt-2">
            <div className="relative w-full flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="جستجو با نام شرکت، لینک ادمین یا شناسه ملی..."
                value={nationalIdInput}
                onChange={e => setNationalIdInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSearch()}
                className="w-full pr-12 pl-10 py-3.5 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 focus:border-amber-500 dark:focus:border-amber-500 rounded-2xl text-sm text-right placeholder:text-right text-slate-900 dark:text-white focus:outline-none shadow-sm transition-all"
                dir="rtl"
              />
              {nationalIdInput && (
                <button
                  onClick={() => setNationalIdInput("")}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                  title="پاک کردن"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => handleSearch()}
                className="w-full sm:w-auto px-6 py-3.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                <span>جستجوی شرکت</span>
              </button>

              {hasSearched && (
                <button
                  onClick={handleClearSearch}
                  className="px-4 py-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  title="پاک کردن جستجو"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>پاک کردن</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>



      {/* SEARCH RESULT DETAILS (DISPLAYED ONLY AFTER SEARCHING) */}
      {hasSearched && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Multiple matches selector if partial national ID matched more than 1 account */}
          {matchingAccounts.length > 1 && (
            <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-4 shadow-xs space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                {matchingAccounts.length} پرونده با این مشخصات یافت شد، لطفاً شرکت مورد نظر را انتخاب نمایید:
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {matchingAccounts.map(acc => (
                  <button
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      (matchedAccount?.id === acc.id)
                        ? "bg-amber-500 text-white shadow-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    }`}
                  >
                    <span>{acc.companyName || "---"}</span>
                    {(acc.nationalId || acc.id) && (
                      <span className="font-mono text-[11px] opacity-80" dir="ltr">({acc.nationalId || acc.id})</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedAccount ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  {matchedAccount.companyName}
                </h3>
              </div>

              {/* Missing Documents & Legal Expert Comments */}
              <div className={`p-5 rounded-2xl border-2 space-y-3 ${
                matchedAccount.rejectionReason 
                  ? "bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60"
                  : matchedAccount.phase === "approved"
                    ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-900/60"
                    : "bg-blue-50/70 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/60"
              }`}>
                <div className="flex items-center gap-2">
                  <ShieldAlert className={`w-5 h-5 ${
                    matchedAccount.rejectionReason ? "text-rose-600" : matchedAccount.phase === "approved" ? "text-emerald-600" : "text-blue-600"
                  }`} />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {matchedAccount.rejectionReason ? "علت نقص مدارک و یادداشت کارشناس حقوقی:" : "وضعیت بررسی مدارک توسط کارشناس حقوقی:"}
                  </h4>
                </div>

                <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                  {matchedAccount.rejectionReason ? (
                    <div className="space-y-3.5">
                      <ul className="space-y-2">
                        {parseRejectionItems(matchedAccount.rejectionReason).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-rose-900 dark:text-rose-200 font-semibold leading-relaxed">
                            <span className="w-5 h-5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>

                      {/* تاریخ، ساعت و نام کارشناس ثبت‌کننده آخرین تغییرات جهت اطلاع کارشناس پشتیبانی */}
                      {(() => {
                        const dt = parseRejectionTimestamp(matchedAccount);
                        const lastChanger = matchedAccount.lastUpdatedBy || matchedAccount.expert || "کارشناس حقوقی";
                        return (
                          <div className="pt-2.5 border-t border-rose-100/80 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-1 rounded-lg border border-rose-200/80 dark:border-rose-900/60 font-bold flex-wrap">
                              <Calendar className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                              <span>تاریخ تغییرات:</span>
                              <span className="font-mono text-xs font-black text-rose-700 dark:text-rose-200" dir="ltr">{dt.date}</span>
                              <span className="text-rose-300 dark:text-rose-800 mx-0.5">|</span>
                              <Clock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                              <span>ساعت دقیق تغییرات:</span>
                              <span className="font-mono text-xs font-black text-rose-700 dark:text-rose-200" dir="ltr">{dt.time}</span>
                            </div>

                            <div className="flex items-center gap-1.5 bg-rose-50/80 dark:bg-rose-950/40 px-3 py-1 rounded-lg border border-rose-200/80 dark:border-rose-900/50 text-[11px]">
                              <User className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                              <span className="text-slate-600 dark:text-slate-300">ثبت آخرین تغییرات توسط:</span>
                              <strong className="font-black text-slate-900 dark:text-white text-xs">{lastChanger}</strong>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : matchedAccount.phase === "approved" ? (
                    <p className="text-emerald-800 dark:text-emerald-300 font-semibold">
                      تمامی اسناد، روزنامه رسمی، احراز صاحبان امضا و شماره شبای شرکتی تایید گردیده و هیچ‌گونه نقصی در پرونده وجود ندارد.
                    </p>
                  ) : (
                    <p className="text-slate-700 dark:text-slate-300">
                      پرونده در مرحله بررسی کارشناس حقوقی است. تاکنون نقص مدارکی ثبت نشده است.
                    </p>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                هیچ حساب حقوقی با مشخصات «{searchedId}» یافت نشد
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                لطفاً نام شرکت، لینک ادمین یا شناسه ملی ۱۱ رقمی اعلام‌شده را مجدداً بررسی فرمایید.
              </p>
              <button
                onClick={handleClearSearch}
                className="mt-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>پاک کردن و جستجوی مجدد</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* READ-ONLY STATUS INSPECTION MODAL FOR REGULAR AGENT */}
      {detailModalAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto">
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col text-slate-800 dark:text-slate-100 overflow-hidden"
            dir="rtl"
          >
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-amber-500/10 dark:bg-amber-950/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      مشاهده وضعیت پرونده: {detailModalAccount.companyName}
                    </h2>
                    {detailModalAccount.subscriptionType === "vip" ? (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full font-black bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                        <Crown className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span>ویژه VIP</span>
                      </span>
                    ) : (
                      <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        عادی استاندارد
                      </span>
                    )}
                    <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                      دسترسی کارشناس معمولی (فقط خواندنی)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    شناسه ملی: <strong className="font-mono text-slate-700 dark:text-slate-300">{detailModalAccount.nationalId || "---"}</strong> | شناسه کاربری: <strong className="font-mono text-slate-700 dark:text-slate-300">{detailModalAccount.id}</strong>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setDetailModalAccount(null)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {/* Status Banner */}
              <div className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-4 ${
                detailModalAccount.phase === "approved"
                  ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                  : detailModalAccount.rejectionReason
                    ? "bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800"
                    : "bg-blue-50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800"
              }`}>
                <div className="space-y-1">
                  <span className="text-xs text-slate-500 font-semibold block">وضعیت فعلی در سامانه احراز هویت:</span>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-slate-900 dark:text-white">
                      {detailModalAccount.lastStatus}
                    </span>
                    <span className="text-xs text-slate-500">
                      (فاز: {detailModalAccount.phase === "approved" ? "تایید نهایی" : detailModalAccount.phase === "processing" ? "در حال پیگیری" : "اطلاعات اولیه"})
                    </span>
                  </div>
                </div>

                <div className="text-left">
                  <span className="text-xs text-slate-400 block">کارشناس مسئول:</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{detailModalAccount.expert}</span>
                </div>
              </div>

              {/* Rejection / Missing Documents Notes */}
              {detailModalAccount.rejectionReason && (
                <div className="p-4 rounded-2xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-rose-700 dark:text-rose-300 font-bold text-xs">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      <span>علت نقص مدارک و یادداشت کارشناس حقوقی جهت اعلام به کاربر:</span>
                    </div>
                    {(() => {
                      const dt = parseRejectionTimestamp(detailModalAccount);
                      const lastChanger = detailModalAccount.lastUpdatedBy || detailModalAccount.expert || "کارشناس حقوقی";
                      return (
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 text-rose-800 dark:text-rose-200 text-[11px] font-bold border border-rose-200/80 dark:border-rose-800 shadow-2xs">
                            <User className="w-3.5 h-3.5 text-rose-600" />
                            <span>ثبت توسط:</span>
                            <strong className="text-slate-900 dark:text-white font-black">{lastChanger}</strong>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 text-rose-800 dark:text-rose-200 text-[11px] font-mono font-bold border border-rose-200/80 dark:border-rose-800 shadow-2xs" dir="ltr">
                            <span className="flex items-center gap-1 text-rose-700 dark:text-rose-300">
                              <Clock className="w-3.5 h-3.5 text-rose-600" />
                              {dt.time}
                            </span>
                            <span className="text-rose-200 dark:text-rose-800">|</span>
                            <span className="flex items-center gap-1 text-rose-700 dark:text-rose-300">
                              <Calendar className="w-3.5 h-3.5 text-rose-600" />
                              {dt.date}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                  <ul className="space-y-1.5">
                    {parseRejectionItems(detailModalAccount.rejectionReason).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-rose-900 dark:text-rose-200 font-semibold leading-relaxed">
                        <span className="w-5 h-5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Copyable Chat Script */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                    <span>متن آماده جهت پاسخگویی به متقاضی در چت آنلاین یا تیکت:</span>
                  </span>

                  <button
                    onClick={() => handleCopyScript(generateChatScript(detailModalAccount))}
                    className="px-3 py-1 bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>کپی پاسخ</span>
                  </button>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  {generateChatScript(detailModalAccount)}
                </p>
              </div>

              {/* Company Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">نوع شرکت</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{detailModalAccount.companyType || "ثبت نشده"}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">شماره ثبت و تاریخ ثبت شرکت</span>
                  <span className="font-bold font-mono text-slate-800 dark:text-slate-200">
                    ثبت: {detailModalAccount.registrationNumber || "---"} {detailModalAccount.registrationDate ? `| تاریخ: ${detailModalAccount.registrationDate}` : ""}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">کد اقتصادی شرکت</span>
                  <span className="font-bold font-mono text-slate-800 dark:text-slate-200">
                    {detailModalAccount.economicCode || "ثبت نشده"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">نماینده ثبت‌نامی / ادمین</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{detailModalAccount.adminName || "---"}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-1">شماره تماس شرکت</span>
                  <span className="font-bold font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                    {detailModalAccount.companyPhone || "---"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 sm:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 block">صاحبان امضا به همراه کدملی و سمت</span>
                    {detailModalAccount.signersRules && (
                      <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                        حق امضا: {detailModalAccount.signersRules}
                      </span>
                    )}
                  </div>
                  {detailModalAccount.signatories && detailModalAccount.signatories.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {detailModalAccount.signatories.map((sig, idx) => (
                        <div key={sig.id || idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-750 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-slate-800 dark:text-slate-200 block">{sig.fullName}</span>
                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">{sig.role}</span>
                          </div>
                          <span className="font-mono text-slate-600 dark:text-slate-400 text-[11px]" dir="ltr">{sig.nationalId}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {detailModalAccount.signers || "مشخص شده در روزنامه رسمی"}
                    </p>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 sm:col-span-2">
                  <span className="text-slate-400 block mb-1">تاریخ آگهی آخرین روزنامه رسمی و استعلام</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    {detailModalAccount.newspaperNumber || "ثبت نشده"}
                  </p>
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 block font-bold">
                    {detailModalAccount.gazetteVerified ? "✓ استعلام روزنامه رسمی تایید گردیده است" : "⏳ در انتظار استعلام یا ارائه مدارک تکمیلی"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 sm:col-span-2">
                  <span className="text-slate-400 block mb-1">اطلاعات حساب و شماره شبای حقوقی</span>
                  <div className="space-y-1">
                    <p className="font-bold font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                      {detailModalAccount.iban || "شماره شبا ثبت نشده است"}
                    </p>
                    {detailModalAccount.accountNumber && (
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        شماره حساب بانکی: <strong className="font-mono text-slate-900 dark:text-white" dir="ltr">{detailModalAccount.accountNumber}</strong>
                      </p>
                    )}
                    <span className="text-[11px] text-slate-500 block">
                      بانک عامل: {detailModalAccount.bankName || "بانک ملی ایران"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Call History */}
              {detailModalAccount.callLogs && detailModalAccount.callLogs.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                    <span>تاریخچه مکالمات کارشناسان حقوقی با متقاضی ({detailModalAccount.callLogs.length}):</span>
                  </h4>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {detailModalAccount.callLogs.map((log, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs flex items-center justify-between gap-3 border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-400">{log.date}</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">{log.expert}</span>
                          <span className="text-slate-600 dark:text-slate-400">{log.result}</span>
                        </div>
                        {log.recallInterval && (
                          <span className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                            {log.recallInterval}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850/50 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                سامانه احراز هویت شرکتی والکس - نگارش حقوقی
              </span>
              <button
                onClick={() => setDetailModalAccount(null)}
                className="px-5 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer transition-all"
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
