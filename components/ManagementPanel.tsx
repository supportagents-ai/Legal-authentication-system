"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Download, 
  Filter, 
  Calendar, 
  ArrowRight, 
  Building2, 
  ShieldCheck, 
  FileSpreadsheet, 
  Search, 
  ExternalLink,
  ChevronDown,
  Layers,
  Sparkles,
  Award,
  KeyRound,
  LogOut,
  FileText,
  Activity,
  ArrowUpRight,
  Info,
  X
} from "lucide-react";
import { LegalAccount, StatusPhase } from "@/lib/mockData";
import { isShamsiDateInPeriod, getTodayShamsiString, normalizePersianSearchText, parseRejectionItems } from "@/lib/utils";
import { AuthUser } from "@/lib/auth";

interface ManagementPanelProps {
  accounts: LegalAccount[];
  onUpdateAccounts: (updated: LegalAccount[]) => void;
  onBackToLanding: () => void;
  onSwitchRole: (role: "landing" | "specialist" | "support" | "management" | "client") => void;
  currentUser?: AuthUser | null;
  onOpenChangePassword?: () => void;
  onLogout?: () => void;
}

const EXPERTS = ["آیگین صدیق", "غزل خدائی", "اسما فاضلی", "امیرعلی حقیقت"];

function isWithdrawnAccount(acc: LegalAccount): boolean {
  return (
    (acc.lastStatus || "").includes("انصراف") ||
    (acc.rejectionReason || "").includes("انصراف") ||
    (acc.callLogs || []).some(log => (log.result || "").includes("انصراف"))
  );
}

export default function ManagementPanel({
  accounts,
  currentUser,
  onOpenChangePassword,
  onLogout,
}: ManagementPanelProps) {
  // Period & Filtering States
  const [selectedPeriod, setSelectedPeriod] = useState<"all" | "today" | "week" | "month" | "year">("all");
  const [selectedExpert, setSelectedExpert] = useState<string>("all");
  const [selectedPhase, setSelectedPhase] = useState<StatusPhase | "all" | "withdrawn">("all");
  const [selectedStatusPreset, setSelectedStatusPreset] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeChartTab, setActiveChartTab] = useState<"status" | "trend" | "experts">("status");
  const [trendMetric, setTrendMetric] = useState<"daily" | "cumulative">("daily");
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const [reasonModalAccount, setReasonModalAccount] = useState<LegalAccount | null>(null);

  // Filtered accounts for management reporting
  const filteredAccounts = useMemo(() => {
    const today = getTodayShamsiString();
    const normQ = normalizePersianSearchText(searchQuery);
    const searchTerms = normQ ? normQ.split(/\s+/).filter(Boolean) : [];

    return accounts.filter(acc => {
      if (searchTerms.length > 0) {
        const searchableRaw = [
          acc.companyName,
          acc.profileUrl,
          acc.id,
          acc.nationalId,
          acc.adminName,
          acc.expert,
          acc.lastStatus,
          acc.prowal,
          acc.date,
          acc.registrationNumber,
          acc.companyPhone,
          acc.signers
        ].filter(Boolean).join(" ");

        const normalizedRecordText = normalizePersianSearchText(searchableRaw);
        const matchesSearch = searchTerms.every(term => normalizedRecordText.includes(term));
        if (!matchesSearch) return false;
      }

      const matchesExpert = selectedExpert === "all" || acc.expert === selectedExpert;
      const isWithdrawn = isWithdrawnAccount(acc);
      const matchesPhase =
        selectedPhase === "all"
          ? true
          : selectedPhase === "withdrawn"
            ? isWithdrawn
            : acc.phase === selectedPhase;
      const matchesTime = isShamsiDateInPeriod(acc.date, selectedPeriod, today);

      let matchesPreset = true;
      if (selectedStatusPreset !== "all") {
        matchesPreset = (acc.lastStatus || "").includes(selectedStatusPreset);
      }

      return matchesExpert && matchesPhase && matchesTime && matchesPreset;
    });
  }, [accounts, searchQuery, selectedExpert, selectedPhase, selectedPeriod, selectedStatusPreset]);

  // Comprehensive management calculations
  const analytics = useMemo(() => {
    const total = filteredAccounts.length;
    const approved = filteredAccounts.filter(x => x.phase === "approved").length;
    const processing = filteredAccounts.filter(x => x.phase === "processing").length;
    const initial = filteredAccounts.filter(x => x.phase === "initial").length;
    const withdrawn = filteredAccounts.filter(isWithdrawnAccount).length;
    const withDefects = filteredAccounts.filter(x => x.rejectionReason && x.rejectionReason.length > 5).length;
    const totalCalls = filteredAccounts.reduce((sum, x) => sum + (x.callLogs?.length || 0), 0);

    const approvedRate = total ? Math.round((approved / total) * 100) : 0;
    const processingRate = total ? Math.round((processing / total) * 100) : 0;
    const initialRate = total ? Math.round((initial / total) * 100) : 0;
    const withdrawnRate = total ? Math.round((withdrawn / total) * 100) : 0;

    // Detailed Status Frequency
    const statusCounts: Record<string, number> = {};
    filteredAccounts.forEach(acc => {
      const st = acc.lastStatus.trim() || "نامشخص";
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    });
    const statusBreakdown = Object.entries(statusCounts)
      .map(([label, count]) => ({
        label,
        count,
        pct: total ? Math.round((count / total) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count);

    // Monthly Timeline Trend
    const monthlyCounts: Record<string, number> = {};
    filteredAccounts.forEach(acc => {
      const parts = acc.date.replace(/\./g, "/").split("/");
      const key = `${parts[0] || "1402"}/${parts[1] || "01"}`;
      monthlyCounts[key] = (monthlyCounts[key] || 0) + 1;
    });
    const monthlyTrend = Object.entries(monthlyCounts)
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // Maximum monthly count for SVG scaling
    const maxMonthCount = Math.max(...monthlyTrend.map(m => m.count), 1);

    // Expert Performance Matrix
    const expertStats: Record<string, { total: number; approved: number; withdrawn: number; calls: number }> = {};
    filteredAccounts.forEach(acc => {
      if (!expertStats[acc.expert]) {
        expertStats[acc.expert] = { total: 0, approved: 0, withdrawn: 0, calls: 0 };
      }
      expertStats[acc.expert].total += 1;
      if (acc.phase === "approved") {
        expertStats[acc.expert].approved += 1;
      }
      if (isWithdrawnAccount(acc)) {
        expertStats[acc.expert].withdrawn += 1;
      }
      expertStats[acc.expert].calls += (acc.callLogs?.length || 0);
    });

    const expertLeaderboard = Object.entries(expertStats)
      .map(([name, s]) => ({
        name,
        total: s.total,
        approved: s.approved,
        withdrawn: s.withdrawn,
        calls: s.calls,
        conversionPct: s.total ? Math.round((s.approved / s.total) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total);

    // Timeline Trend Analysis (Dynamic, derived purely from actual registered accounts)
    const dateMap: Record<string, {
      date: string;
      sortKey: number;
      total: number;
      approved: number;
      processing: number;
      initial: number;
      withdrawn: number;
      companies: string[];
    }> = {};

    filteredAccounts.forEach(acc => {
      const rawDate = (acc.date || "").trim();
      if (!rawDate) return;
      const cleaned = rawDate.replace(/[\.\-]/g, "/");
      const parts = cleaned.split("/");
      const formattedDate = parts.length === 3 
        ? `${parts[0]}/${parts[1].padStart(2, "0")}/${parts[2].padStart(2, "0")}`
        : cleaned;

      const numParts = formattedDate.split("/").map(x => parseInt(x, 10));
      const sortKey = (numParts.length >= 3 && !isNaN(numParts[0])) 
        ? numParts[0] * 10000 + (numParts[1] || 1) * 100 + (numParts[2] || 1)
        : 0;

      if (!dateMap[formattedDate]) {
        dateMap[formattedDate] = {
          date: formattedDate,
          sortKey,
          total: 0,
          approved: 0,
          processing: 0,
          initial: 0,
          withdrawn: 0,
          companies: []
        };
      }

      dateMap[formattedDate].total += 1;
      if (acc.phase === "approved") dateMap[formattedDate].approved += 1;
      else if (acc.phase === "processing") dateMap[formattedDate].processing += 1;
      else dateMap[formattedDate].initial += 1;

      if (isWithdrawnAccount(acc)) {
        dateMap[formattedDate].withdrawn += 1;
      }

      if (acc.companyName && !dateMap[formattedDate].companies.includes(acc.companyName)) {
        dateMap[formattedDate].companies.push(acc.companyName);
      }
    });

    const sortedTrendPoints = Object.values(dateMap).sort((a, b) => a.sortKey - b.sortKey);

    let cumulativeTotal = 0;
    let cumulativeApproved = 0;
    let cumulativeWithdrawn = 0;
    const trendPoints: Array<(typeof sortedTrendPoints)[number] & {
      cumulativeTotal: number;
      cumulativeApproved: number;
      cumulativeWithdrawn: number;
    }> = [];
    for (const pt of sortedTrendPoints) {
      cumulativeTotal += pt.total;
      cumulativeApproved += pt.approved;
      cumulativeWithdrawn += pt.withdrawn;
      trendPoints.push({
        ...pt,
        cumulativeTotal,
        cumulativeApproved,
        cumulativeWithdrawn
      });
    }

    const maxDailyTrend = trendPoints.length > 0 ? Math.max(...trendPoints.map(p => p.total), 1) : 1;
    const maxCumulativeTrend = trendPoints.length > 0 ? Math.max(...trendPoints.map(p => p.cumulativeTotal), 1) : 1;
    const peakDatePoint = trendPoints.length > 0 ? [...trendPoints].sort((a, b) => b.total - a.total)[0] : null;
    const avgDailyRegistration = trendPoints.length > 0 ? (total / trendPoints.length).toFixed(1) : "0";

    return {
      total,
      approved,
      processing,
      initial,
      withdrawn,
      withDefects,
      totalCalls,
      approvedRate,
      processingRate,
      initialRate,
      withdrawnRate,
      statusBreakdown,
      monthlyTrend,
      maxMonthCount,
      expertLeaderboard,
      trendPoints,
      maxDailyTrend,
      maxCumulativeTrend,
      peakDatePoint,
      avgDailyRegistration
    };
  }, [filteredAccounts]);

  // Export Management Report to Excel CSV (UTF-8 BOM)
  const handleExportManagementReport = () => {
    const headers = [
      "تاریخ ثبت نام در والکس",
      "نام شرکت",
      "شناسه ملی",
      "کد کاربری (UID)",
      "کارشناس حقوقی",
      "آخرین وضعیت فرآیند",
      "فاز کلی",
      "نام نماینده / ادمین",
      "درصد تکمیل فرم",
      "تعداد تماس‌های پیگیری",
      "علت نقص یا توضیحات کارشناس"
    ];

    const rows = filteredAccounts.map(acc => [
      acc.date,
      acc.companyName,
      acc.nationalId || "",
      acc.id,
      acc.expert,
      acc.lastStatus,
      acc.phase === "approved" ? "تایید نهایی" : acc.phase === "processing" ? "در جریان" : "اطلاعات اولیه",
      acc.adminName || "",
      `${acc.formCompletionPercentage || 0}%`,
      acc.callLogs?.length || 0,
      acc.rejectionReason || "بدون نقص"
    ]);

    let csv = "\uFEFF";
    csv += headers.join(",") + "\n";
    rows.forEach(r => {
      const sanitized = r.map(v => {
        const str = String(v ?? "").replace(/"/g, '""');
        return str.includes(",") || str.includes("\n") ? `"${str}"` : str;
      });
      csv += sanitized.join(",") + "\n";
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Wallex-Management-Audit-Report-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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

        {/* Actions & User Profile */}
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
          <button
            onClick={handleExportManagementReport}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>خروجی اکسل مدیریتی</span>
          </button>

          {/* User Profile & Change Password */}
          {currentUser && (
            <div className="flex items-center gap-2 bg-purple-50 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800/60 rounded-xl px-3 py-1.5 text-xs">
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

      {/* Management Reporting Charts Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
        {/* Chart Header & Tab Toggles */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-purple-600" />
              <span>نمودارهای تحلیلی و گزارش‌گیری وضعیت احراز هویت</span>
            </h3>
          </div>

          {/* Chart View Toggles */}
          <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex text-xs font-bold">
            <button
              onClick={() => setActiveChartTab("status")}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeChartTab === "status"
                  ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              توزیع وضعیت‌ها
            </button>

            <button
              onClick={() => setActiveChartTab("trend")}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeChartTab === "trend"
                  ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>نمودار ترند تحلیلی</span>
            </button>

            <button
              onClick={() => setActiveChartTab("experts")}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeChartTab === "experts"
                  ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              عملکرد کارشناسان
            </button>
          </div>
        </div>

        {/* CHART 1: STATUS DISTRIBUTION BREAKDOWN */}
        {activeChartTab === "status" && (
          <div className="space-y-4">
            {selectedStatusPreset !== "all" && (
              <div className="flex items-center justify-end gap-2 text-xs">
                <span className="text-purple-600 dark:text-purple-400 font-bold text-[11px]">فیلتر وضعیت فعال: {selectedStatusPreset}</span>
                <button
                  onClick={() => setSelectedStatusPreset("all")}
                  className="text-[10px] text-rose-600 hover:underline font-bold"
                >
                  (حذف فیلتر)
                </button>
              </div>
            )}

            <div className="w-full">
              {/* Macro Phase Progress Bars */}
              <div className="space-y-3.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    آمار و درصد فازهای کلان احراز هویت:
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono">
                    مجموع: {analytics.total} پرونده
                  </span>
                </div>

                {/* 1. Approved */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                      تأیید نهایی شده (سطح ۲)
                    </span>
                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                      {analytics.approved} شرکت ({analytics.approvedRate}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${analytics.approvedRate}%` }} />
                  </div>
                </div>

                {/* 2. Processing */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-purple-700 dark:text-purple-400">
                      <span className="w-2 h-2 rounded-full bg-purple-500 inline-block" />
                      در مرحله تایید و تبادل قرارداد
                    </span>
                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                      {analytics.processing} شرکت ({analytics.processingRate}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-purple-500 rounded-full transition-all duration-500" style={{ width: `${analytics.processingRate}%` }} />
                  </div>
                </div>

                {/* 3. Initial */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-400">
                      <span className="w-2 h-2 rounded-full bg-slate-400 inline-block" />
                      اطلاعات اولیه / پیش‌نویس
                    </span>
                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                      {analytics.initial} شرکت ({analytics.initialRate}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-slate-400 rounded-full transition-all duration-500" style={{ width: `${analytics.initialRate}%` }} />
                  </div>
                </div>

                {/* 4. Withdrawn */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                      <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                      انصراف از ثبت نام
                    </span>
                    <span className="font-mono text-xs text-rose-700 dark:text-rose-300">
                      {analytics.withdrawn} شرکت ({analytics.withdrawnRate}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-500 rounded-full transition-all duration-500" style={{ width: `${analytics.withdrawnRate}%` }} />
                  </div>
                </div>

                {/* 5. Defects */}
                <div className="space-y-1 pt-1.5 border-t border-slate-200 dark:border-slate-750">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                      <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                      دارای نقص مدارک / نیازمند اقدام
                    </span>
                    <span className="font-mono text-xs text-amber-700 dark:text-amber-300">
                      {analytics.withDefects} شرکت ({analytics.total ? Math.round((analytics.withDefects / analytics.total) * 100) : 0}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-amber-500 rounded-full transition-all duration-500" 
                      style={{ width: `${analytics.total ? Math.round((analytics.withDefects / analytics.total) * 100) : 0}%` }} 
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CHART 2: DYNAMIC TIMELINE TREND CHART (Purely Dynamic, No Default Data) */}
        {activeChartTab === "trend" && (
          <div className="space-y-5">
            {/* Trend Highlights & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-purple-600" />
                  <span>نمودار ترند پیوسته ثبت و پیشرفت پرونده‌های حقوقی</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  تحلیل شتاب زمانی، حجم ورودی و روند تایید بر اساس اطلاعات ثبت‌شده در سیستم
                </p>
              </div>

              {/* Metric Toggle */}
              {analytics.trendPoints.length > 0 && (
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
                  <button
                    onClick={() => setTrendMetric("daily")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      trendMetric === "daily"
                        ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-2xs font-bold"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    حجم ثبت در هر تاریخ
                  </button>
                  <button
                    onClick={() => setTrendMetric("cumulative")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      trendMetric === "cumulative"
                        ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-2xs font-bold"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    روند رشد تجمعی
                  </button>
                </div>
              )}
            </div>

            {/* Zero State / Empty State: Strictly NO default data */}
            {analytics.trendPoints.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-dashed border-slate-300 dark:border-slate-700/80 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto shadow-xs">
                  <TrendingUp className="w-8 h-8" />
                </div>
                <div className="max-w-md mx-auto space-y-2">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    داده‌ای جهت رسم نمودار ترند ثبت نشده است
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    این نمودار فاقد هرگونه داده پیش‌فرض یا ساختگی است. به محض اینکه اطلاعات پرونده‌های حقوقی جدید در سامانه ثبت شوند، نمودار ترند زمانی، سرعت ثبت و منحنی تایید نهایی به‌صورت خودکار در این بخش تشکیل شده و گزارش آماری به مدیران ارائه خواهد شد.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
                  <span>آماده تحلیل و رسم نمودار با ثبت اولین اطلاعات حقوقی جدید</span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Trend Summary KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                      تعداد تاریخ‌های ثبت
                    </span>
                    <p className="text-xl font-black text-slate-900 dark:text-white">
                      {analytics.trendPoints.length} <span className="text-xs font-normal text-slate-400">بازه</span>
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-purple-500" />
                      بیشترین ثبت در یک تاریخ
                    </span>
                    <p className="text-xl font-black text-purple-700 dark:text-purple-300">
                      {analytics.maxDailyTrend}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                      میانگین ثبت روزانه
                    </span>
                    <p className="text-xl font-black text-indigo-700 dark:text-indigo-300">
                      {analytics.avgDailyRegistration} <span className="text-xs font-normal text-slate-400">پرونده/روز</span>
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      نرخ نهایی تایید ترند
                    </span>
                    <p className="text-xl font-black text-emerald-700 dark:text-emerald-300">
                      {analytics.approvedRate}% <span className="text-xs font-normal text-slate-400">({analytics.approved} از {analytics.total})</span>
                    </p>
                  </div>
                </div>

                {/* SVG Trend Area & Line Chart */}
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-1 bg-purple-600 rounded-full" />
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {trendMetric === "cumulative" ? "مجموع تجمعی پرونده‌ها" : "تعداد ثبت شده"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-1 bg-emerald-500 rounded-full" />
                        <span className="font-bold text-slate-700 dark:text-slate-300">تایید نهایی شده</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-1 bg-rose-500 rounded-full" />
                        <span className="font-bold text-slate-700 dark:text-slate-300">انصراف از ثبت نام</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">
                      مقیاس: {trendMetric === "cumulative" ? analytics.maxCumulativeTrend : analytics.maxDailyTrend} پرونده
                    </span>
                  </div>

                  {/* SVG Canvas */}
                  {(() => {
                    const isCum = trendMetric === "cumulative";
                    const maxVal = Math.max(isCum ? analytics.maxCumulativeTrend : analytics.maxDailyTrend, 1);
                    const pts = analytics.trendPoints;
                    const W = 720;
                    const H = 150;
                    const padX = 40;
                    const padTop = 20;
                    const padBottom = 30;

                    const coords = pts.map((pt, i) => {
                      const x = padX + (pts.length === 1 ? W / 2 : (i / (pts.length - 1)) * W);
                      const val = isCum ? pt.cumulativeTotal : pt.total;
                      const y = padTop + H - (val / maxVal) * H;
                      const appVal = isCum ? pt.cumulativeApproved : pt.approved;
                      const yApp = padTop + H - (appVal / maxVal) * H;
                      const wdVal = isCum ? pt.cumulativeWithdrawn : pt.withdrawn;
                      const yWd = padTop + H - (wdVal / maxVal) * H;
                      return { x, y, yApp, yWd, pt, val, appVal, wdVal };
                    });

                    const buildCurve = (points: { x: number; y: number }[]) => {
                      if (points.length === 0) return "";
                      if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
                      let d = `M ${points[0].x} ${points[0].y}`;
                      for (let i = 0; i < points.length - 1; i++) {
                        const p0 = points[i === 0 ? 0 : i - 1];
                        const p1 = points[i];
                        const p2 = points[i + 1];
                        const p3 = points[i + 2] || p2;
                        const cp1x = p1.x + (p2.x - p0.x) / 6;
                        const cp1y = p1.y + (p2.y - p0.y) / 6;
                        const cp2x = p2.x - (p3.x - p1.x) / 6;
                        const cp2y = p2.y - (p3.y - p1.y) / 6;
                        d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
                      }
                      return d;
                    };

                    const totalCurve = buildCurve(coords.map(c => ({ x: c.x, y: c.y })));
                    const appCurve = buildCurve(coords.map(c => ({ x: c.x, y: c.yApp })));
                    const withdrawnCurve = buildCurve(coords.map(c => ({ x: c.x, y: c.yWd })));
                    const bottomY = padTop + H;
                    const areaPath = coords.length > 1
                      ? `${totalCurve} L ${coords[coords.length - 1].x} ${bottomY} L ${coords[0].x} ${bottomY} Z`
                      : "";

                    const hoveredPoint = hoveredTrendIdx !== null ? coords[hoveredTrendIdx] : null;

                    return (
                      <div className="relative">
                        <svg
                          viewBox={`0 0 ${W + padX * 2} ${H + padTop + padBottom}`}
                          className="w-full h-56 select-none overflow-visible"
                        >
                          <defs>
                            <linearGradient id="trendAreaGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#9333ea" stopOpacity="0.32" />
                              <stop offset="100%" stopColor="#9333ea" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          {/* Grid Lines */}
                          {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                            const y = padTop + H - pct * H;
                            const labelVal = Math.round(pct * maxVal);
                            return (
                              <g key={idx}>
                                <line
                                  x1={padX}
                                  y1={y}
                                  x2={padX + W}
                                  y2={y}
                                  stroke="currentColor"
                                  className="text-slate-200 dark:text-slate-800"
                                  strokeDasharray={pct === 0 ? "none" : "3 3"}
                                />
                                <text
                                  x={padX - 8}
                                  y={y + 4}
                                  textAnchor="end"
                                  className="text-[10px] fill-slate-400 font-mono"
                                >
                                  {labelVal}
                                </text>
                              </g>
                            );
                          })}

                          {/* Area Fill */}
                          {areaPath && (
                            <path d={areaPath} fill="url(#trendAreaGradient)" />
                          )}

                          {/* Total Line Curve */}
                          {totalCurve && (
                            <path
                              d={totalCurve}
                              fill="none"
                              stroke="#9333ea"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                          {/* Approved Line Curve */}
                          {appCurve && (
                            <path
                              d={appCurve}
                              fill="none"
                              stroke="#10b981"
                              strokeWidth="2.2"
                              strokeDasharray="4 2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                          {/* Withdrawn Line Curve */}
                          {withdrawnCurve && (
                            <path
                              d={withdrawnCurve}
                              fill="none"
                              stroke="#f43f5e"
                              strokeWidth="2"
                              strokeDasharray="3 3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                          {/* Active Hover Vertical Guide */}
                          {hoveredPoint && (
                            <line
                              x1={hoveredPoint.x}
                              y1={padTop}
                              x2={hoveredPoint.x}
                              y2={bottomY}
                              stroke="#9333ea"
                              strokeDasharray="3 3"
                              strokeWidth="1.5"
                              opacity="0.8"
                            />
                          )}

                          {/* Data Nodes */}
                          {coords.map((c, idx) => {
                            const isHovered = hoveredTrendIdx === idx;
                            return (
                              <g
                                key={idx}
                                onMouseEnter={() => setHoveredTrendIdx(idx)}
                                onMouseLeave={() => setHoveredTrendIdx(null)}
                                className="cursor-pointer"
                              >
                                <circle
                                  cx={c.x}
                                  cy={c.y}
                                  r={isHovered ? 7 : 4.5}
                                  className="fill-white dark:fill-slate-900 stroke-purple-600 stroke-[3px] transition-all"
                                />
                                {c.appVal > 0 && (
                                  <circle
                                    cx={c.x}
                                    cy={c.yApp}
                                    r={isHovered ? 5 : 3.5}
                                    className="fill-white dark:fill-slate-900 stroke-emerald-500 stroke-[2.5px] transition-all"
                                  />
                                )}
                                {c.wdVal > 0 && (
                                  <circle
                                    cx={c.x}
                                    cy={c.yWd}
                                    r={isHovered ? 5 : 3.5}
                                    className="fill-white dark:fill-slate-900 stroke-rose-500 stroke-[2.5px] transition-all"
                                  />
                                )}
                                {/* X-axis Date Label */}
                                <text
                                  x={c.x}
                                  y={bottomY + 18}
                                  textAnchor="middle"
                                  className="text-[10px] fill-slate-500 dark:fill-slate-400 font-mono"
                                >
                                  {c.pt.date.split("/").slice(1).join("/")}
                                </text>
                              </g>
                            );
                          })}
                        </svg>

                        {/* Interactive Tooltip Card */}
                        {hoveredPoint && (
                          <div 
                            className="absolute top-2 left-1/2 -translate-x-1/2 z-20 p-3 bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 rounded-xl shadow-lg pointer-events-none text-xs space-y-1.5 min-w-[240px]"
                          >
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1 font-mono font-bold">
                              <span className="text-slate-800 dark:text-slate-200">{hoveredPoint.pt.date}</span>
                              <span className="text-purple-600 dark:text-purple-400">
                                {isCum ? `مجموع تا این تاریخ: ${hoveredPoint.val}` : `${hoveredPoint.val} پرونده`}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1 text-[11px] text-center pt-0.5">
                              <div className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded p-1">
                                <span className="block font-bold">{hoveredPoint.pt.approved}</span>
                                <span className="text-[10px]">تایید شده</span>
                              </div>
                              <div className="bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 rounded p-1">
                                <span className="block font-bold">{hoveredPoint.pt.processing}</span>
                                <span className="text-[10px]">در جریان</span>
                              </div>
                              <div className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded p-1">
                                <span className="block font-bold">{hoveredPoint.pt.initial}</span>
                                <span className="text-[10px]">اولیه</span>
                              </div>
                              <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 rounded p-1">
                                <span className="block font-bold">{hoveredPoint.pt.withdrawn}</span>
                                <span className="text-[10px]">انصراف</span>
                              </div>
                            </div>
                            {hoveredPoint.pt.companies.length > 0 && (
                              <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                                <span className="font-semibold text-slate-700 dark:text-slate-300">شرکت‌ها: </span>
                                {hoveredPoint.pt.companies.slice(0, 3).join("، ")}
                                {hoveredPoint.pt.companies.length > 3 && ` و ${hoveredPoint.pt.companies.length - 3} شرکت دیگر`}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Chronological Registrations Feed */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      ترتیب زمانی ثبت پرونده‌های حقوقی جدید:
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {analytics.trendPoints.length} تاریخ ثبت‌شده
                    </span>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
                    {analytics.trendPoints.map((pt, idx) => (
                      <div
                        key={idx}
                        className="flex-shrink-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs space-y-1 hover:border-purple-300 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-3 font-mono font-bold">
                          <span className="text-slate-800 dark:text-slate-200">{pt.date}</span>
                          <span className="px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px]">
                            {pt.total} پرونده
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                          {pt.companies.join("، ") || "نامشخص"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CHART 3: EXPERTS PERFORMANCE LEADERBOARD */}
        {activeChartTab === "experts" && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
              ماتریس عملکرد کارشناسان حقوقی والکس:
            </h4>

            {analytics.expertLeaderboard.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800">
                هنوز پرونده‌ای جهت ارزیابی کارشناسان ثبت نشده است.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {analytics.expertLeaderboard.map((exp, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold text-xs flex items-center justify-center">
                        {idx + 1}
                      </div>
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">{exp.name}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 block">کل پرونده</span>
                      <strong className="text-slate-900 dark:text-white font-mono">{exp.total}</strong>
                    </div>

                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-emerald-600 block">تایید شده</span>
                      <strong className="text-emerald-600 font-mono">{exp.approved}</strong>
                    </div>

                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-rose-500 block">انصراف</span>
                      <strong className="text-rose-600 font-mono">{exp.withdrawn}</strong>
                    </div>

                    <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-indigo-500 block">تماس‌ها</span>
                      <strong className="text-indigo-600 font-mono">{exp.calls}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}
      </div>

      {/* Filter & Control Bar (Placed Below Charts, Above Audit Table) */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Search */}
        <div className="relative w-full lg:w-96 flex-shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            dir="rtl"
            placeholder="جستجوی نام شرکت،لینک شرکت"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pr-9.5 pl-8 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-right placeholder:text-right focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="پاک کردن جستجو"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
          {/* Period Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedPeriod}
              onChange={e => setSelectedPeriod(e.target.value as any)}
              className="bg-transparent focus:outline-none text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="all">همه بازه‌های زمانی</option>
              <option value="today">امروز</option>
              <option value="week">۷ روز اخیر</option>
              <option value="month">ماه جاری</option>
              <option value="year">سال جاری</option>
            </select>
          </div>

          {/* Expert Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedExpert}
              onChange={e => setSelectedExpert(e.target.value)}
              className="bg-transparent focus:outline-none text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="all">همه کارشناسان حقوقی</option>
              {EXPERTS.map(exp => (
                <option key={exp} value={exp}>{exp}</option>
              ))}
            </select>
          </div>

          {/* Phase Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedPhase}
              onChange={e => setSelectedPhase(e.target.value as StatusPhase | "all" | "withdrawn")}
              className="bg-transparent focus:outline-none text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
            >
              <option value="all">همه فازها</option>
              <option value="approved">تأیید نهایی شده (سبز)</option>
              <option value="processing">در مرحله تایید و قرارداد (بنفش)</option>
              <option value="initial">اطلاعات اولیه / نیازمند اقدام</option>
              <option value="withdrawn">انصراف از ثبت نام</option>
            </select>
          </div>

          {/* Reset button */}
          {(searchQuery || selectedPeriod !== "all" || selectedExpert !== "all" || selectedPhase !== "all" || selectedStatusPreset !== "all") && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedPeriod("all");
                setSelectedExpert("all");
                setSelectedPhase("all");
                setSelectedStatusPreset("all");
              }}
              className="text-xs text-red-600 hover:text-red-700 font-bold px-2 py-1 cursor-pointer"
            >
              پاک‌سازی
            </button>
          )}
        </div>
      </div>

      {/* Main Management Records Audit Table (Displayed when search or any filter is active) */}
      {(searchQuery.trim() !== "" || selectedPeriod !== "all" || selectedExpert !== "all" || selectedPhase !== "all" || selectedStatusPreset !== "all") && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden animate-in fade-in duration-200">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-600" />
                <span>فهرست تفصیلی پرونده‌های حقوقی جهت بررسی مدیریتی</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-mono">
                {filteredAccounts.length} پرونده
              </span>
            </div>

            <button
              onClick={handleExportManagementReport}
              className="text-xs text-purple-600 dark:text-purple-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دانلود کل این گزارش (CSV)</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-850 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-800">
                  <th className="p-4">تاریخ ثبت</th>
                  <th className="p-4">نام و شناسه ملی شرکت</th>
                  <th className="p-4">کارشناس مسئول</th>
                  <th className="p-4">وضعیت احراز هویت</th>
                  <th className="p-4">علت عدم تایید مدارک</th>
                  <th className="p-4">تماس‌های پیگیری</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400">
                      <p className="font-semibold text-sm text-slate-600 dark:text-slate-300">
                        {searchQuery.trim() !== ""
                          ? `پرونده‌ای با نام یا مشخصات «${searchQuery}» مطابق فیلترهای انتخاب‌شده یافت نشد.`
                          : "هیچ پرونده‌ای مطابق فیلترهای انتخاب‌شده یافت نشد."}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSelectedPeriod("all");
                          setSelectedExpert("all");
                          setSelectedPhase("all");
                          setSelectedStatusPreset("all");
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 rounded-xl text-xs font-bold hover:bg-purple-100 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        پاک کردن فیلترها
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map(acc => (
                    <tr key={acc.id} className="border-b dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors">
                      <td className="p-4 font-mono text-slate-500">
                        {acc.date}
                      </td>

                      <td className="p-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                          <span>{acc.companyName}</span>
                        </div>
                        {acc.nationalId && (
                          <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-purple-600 dark:text-purple-400">شناسه ملی: {acc.nationalId}</span>
                          </div>
                        )}
                      </td>

                      <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">
                        {acc.expert}
                      </td>

                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {acc.lastStatus}
                        </span>
                      </td>

                      <td className="p-4 max-w-[260px] align-top">
                        {acc.rejectionReason ? (() => {
                          const items = parseRejectionItems(acc.rejectionReason);
                          const firstItem = items[0] || acc.rejectionReason;
                          const isLong = items.length > 1 || firstItem.length > 25;
                          const previewText = firstItem.length > 25
                            ? firstItem.slice(0, 24).trim() + "..."
                            : firstItem;
                          return (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-xs flex-wrap">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                <span className="font-semibold text-rose-800 dark:text-rose-300">
                                  {items.length > 1 ? `(${items.length} مورد) ` : ""}{previewText}
                                </span>
                                {isLong && (
                                  <button
                                    type="button"
                                    onClick={() => setReasonModalAccount(acc)}
                                    className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-[10px] font-bold cursor-pointer transition-colors shrink-0"
                                    title="مشاهده متن کامل علت نقص در پنجره"
                                  >
                                    بیشتر
                                  </button>
                                )}
                              </div>
                              {acc.rejectionUpdatedAt && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono block">
                                  {acc.rejectionUpdatedAt}
                                </span>
                              )}
                            </div>
                          );
                        })() : (
                          <span className="text-slate-400 text-[11px]">
                            {acc.phase === "approved" ? "— (تایید نهایی شده)" : "— (بدون نقص مدارک)"}
                          </span>
                        )}
                      </td>

                      <td className="p-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {acc.callLogs?.length || 0} تماس
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Dialog for Full Rejection Reason (پنجره مشاهده کامل علت عدم تایید مدارک) */}
      {reasonModalAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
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
                    {reasonModalAccount.companyName}
                    {reasonModalAccount.nationalId && (
                      <span className="font-mono text-[11px] mr-1.5 opacity-80" dir="ltr">({reasonModalAccount.nationalId})</span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReasonModalAccount(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                title="بستن پنجره"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-3">
              <div className="p-4 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-2xl">
                <span className="text-[11px] font-bold text-rose-800 dark:text-rose-300 block mb-2">
                  موارد ثبت‌شده عدم تایید و توضیحات ({parseRejectionItems(reasonModalAccount.rejectionReason).length} مورد):
                </span>
                <ul className="space-y-2">
                  {parseRejectionItems(reasonModalAccount.rejectionReason).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-rose-950 dark:text-rose-100 leading-relaxed">
                      <span className="w-5 h-5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="break-words">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Meta details: Date, Expert */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-0.5">کارشناس حقوقی مسئول:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{reasonModalAccount.expert}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-0.5">تاریخ و ساعت ثبت نقص:</span>
                  <span className="font-bold font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                    {reasonModalAccount.rejectionUpdatedAt || reasonModalAccount.date}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setReasonModalAccount(null)}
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
