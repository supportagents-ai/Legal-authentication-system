"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { LogOut, X } from "lucide-react";
import type { LegalAccount } from "@/lib/mockData";
import { AuthUser, fetchCurrentUser, getAuthHeaders, logoutUser } from "@/lib/auth";
import LandingPage from "@/components/LandingPage";

const PanelLoader = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
    <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    <span className="text-xs font-semibold">در حال بارگذاری پنل...</span>
  </div>
);

const LegalSpecialistPanel = dynamic(() => import("@/components/LegalSpecialistPanel"), {
  ssr: false,
  loading: PanelLoader,
});
const ManagementPanel = dynamic(() => import("@/components/ManagementPanel"), {
  ssr: false,
  loading: PanelLoader,
});
const SupportAgentPanel = dynamic(() => import("@/components/SupportAgentPanel"), {
  ssr: false,
  loading: PanelLoader,
});
const LegalRegistrationModal = dynamic(() => import("@/components/LegalRegistrationModal"), {
  ssr: false,
});
const ChangePasswordModal = dynamic(() => import("@/components/ChangePasswordModal"), {
  ssr: false,
});

const EXPERTS = ["آیگین صدیق", "غزل خدائی", "اسما فاضلی", "امیرعلی حقیقت"];

async function persistAccountsToDatabase(data: LegalAccount[]): Promise<LegalAccount[] | null> {
  try {
    const res = await fetch("/api/accounts", {
      method: "PUT",
      credentials: "include",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ accounts: data }),
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    return Array.isArray(json?.accounts) ? (json.accounts as LegalAccount[]) : null;
  } catch {
    return null;
  }
}

const LEGACY_ACCOUNT_KEYS = [
  "wallex_legal_accounts_v5_clean",
  "wallex_legal_accounts",
  "wallex_legal_accounts_v4",
  "wallex_legal_accounts_v3",
  "wallex_legal_accounts_v2",
  "wallex_legal_accounts_v1",
];

const LEGACY_AUTH_KEYS = [
  "wallex_auth_users_v6_rbac",
  "wallex_auth_current_user_v6_rbac",
];

async function migrateLegacyLocalStorageToSqlite(role: "specialist" | "management" | "support"): Promise<LegalAccount[] | null> {
  if (typeof window === "undefined" || role === "support") return null;
  try {
    const collected: LegalAccount[] = [];
    const foundAccountKeys: string[] = [];

    for (const key of LEGACY_ACCOUNT_KEYS) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      foundAccountKeys.push(key);
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          collected.push(...(parsed as LegalAccount[]));
        }
      } catch {
        // Ignore malformed legacy entry and still clear it after migration
      }
    }

    let migratedAccounts: LegalAccount[] | null = null;
    if (collected.length > 0) {
      const res = await fetch("/api/accounts/migrate", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ accounts: collected }),
      });
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      if (Array.isArray(json?.accounts)) {
        migratedAccounts = json.accounts as LegalAccount[];
      }
    }

    // Clear legacy account & auth keys from browser localStorage once migration succeeded
    for (const key of [...foundAccountKeys, ...LEGACY_AUTH_KEYS]) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }

    return migratedAccounts;
  } catch {
    return null;
  }
}

async function fetchAccountsFromDatabase(): Promise<LegalAccount[]> {
  const res = await fetch("/api/accounts", {
    method: "GET",
    credentials: "include",
    headers: getAuthHeaders(),
    cache: "no-store",
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  return Array.isArray(json?.accounts) ? (json.accounts as LegalAccount[]) : [];
}

function isValidRole(role: unknown): role is "specialist" | "management" | "support" {
  return role === "specialist" || role === "management" || role === "support";
}

export default function Home() {
  const [currentRole, setCurrentRole] = useState<"landing" | "specialist" | "management" | "support">("landing");
  const [accounts, setAccounts] = useState<LegalAccount[]>([]);

  // Authentication & Security State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  // Quick Direct Registration modal trigger
  const [isQuickRegistrationOpen, setIsQuickRegistrationOpen] = useState(false);
  const mockDataRef = useRef<typeof import("@/lib/mockData") | null>(null);

  const loadAccountsFromSqlite = async (
    role: "specialist" | "management" | "support",
    isCancelled?: () => boolean
  ) => {
    const migrated = await migrateLegacyLocalStorageToSqlite(role);
    const [dbAccounts, mockData] = await Promise.all([
      migrated ? Promise.resolve(migrated) : fetchAccountsFromDatabase(),
      mockDataRef.current ? Promise.resolve(mockDataRef.current) : import("@/lib/mockData"),
    ]);
    mockDataRef.current = mockData;
    if (!isCancelled?.()) {
      setAccounts(mockData.consolidateLegalAccounts(dbAccounts));
    }
  };

  useEffect(() => {
    let cancelled = false;

    // 1. Dark Mode initialization
    try {
      const storedDark = localStorage.getItem("wallex_dark_mode");
      if (storedDark === "true") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    } catch {
      // Ignore storage errors
    }

    // 2. Restore authenticated session & load corporate accounts strictly from SQLite
    void (async () => {
      if (cancelled) return;

      try {
        const activeUser = await fetchCurrentUser();
        if (!cancelled && activeUser && isValidRole(activeUser.role)) {
          setCurrentUser(activeUser);
          setCurrentRole(activeUser.role);
          await loadAccountsFromSqlite(activeUser.role, () => cancelled);
        }
      } catch (err) {
        console.error("Failed to initialize session/database:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const saveToStorage = (updatedList: LegalAccount[]) => {
    const mod = mockDataRef.current;
    const consolidated = mod ? mod.consolidateLegalAccounts(updatedList) : updatedList;
    setAccounts(consolidated);
    void persistAccountsToDatabase(consolidated).then((saved) => {
      if (saved && saved.length >= 0) {
        setAccounts(saved);
      }
    });
  };

  // Direct login without intermediate role selection screen:
  // Role is automatically determined by credentials verified against SQLite!
  const handleLoginSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    const resolvedRole = isValidRole(user.role) ? user.role : "specialist";
    setCurrentRole(resolvedRole);
    void loadAccountsFromSqlite(resolvedRole).catch((err) => {
      console.error("Failed to load accounts from SQLite:", err);
    });
  };

  // Logout Confirmation Modal State
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleRequestLogout = () => {
    setIsLogoutModalOpen(true);
  };

  const handleConfirmLogout = () => {
    setIsLogoutModalOpen(false);
    void logoutUser();
    setCurrentUser(null);
    setAccounts([]);
    setCurrentRole("landing");
  };

  const handleCancelLogout = () => {
    setIsLogoutModalOpen(false);
  };

  const handleLogout = () => {
    handleRequestLogout();
  };

  const handleQuickRegistrationSave = (newAccount: LegalAccount) => {
    const updated = [newAccount, ...accounts];
    saveToStorage(updated);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-100 flex flex-col transition-colors duration-200 relative overflow-x-hidden">
      {/* Background Wallex Logo Watermark (Straight & more prominent) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden select-none"
      >
        <div className="relative w-[520px] sm:w-[780px] lg:w-[1050px] h-[190px] sm:h-[290px] lg:h-[380px] opacity-[0.10] dark:opacity-[0.14]">
          <Image
            src="/assets/aistudio/image_c21ed8d6.png"
            alt="Wallex Watermark"
            fill
            className="object-contain"
            priority
          />
        </div>
      </div>

      <div className="relative z-10 flex-1 flex flex-col">
        {/* Screen 1: Minimalist Login Entry */}
        {currentRole === "landing" && (
          <div className="flex-1 transition-opacity duration-200">
            <LandingPage onLoginSuccess={handleLoginSuccess} />
          </div>
        )}

        {/* Screen 2: Direct Legal Specialist Panel for Legal Team */}
        {currentRole === "specialist" && (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 transition-opacity duration-200">
            <LegalSpecialistPanel
              accounts={accounts}
              onUpdateAccounts={saveToStorage}
              onBackToLanding={handleLogout}
              onSwitchRole={() => {}}
              currentUser={currentUser}
              onOpenChangePassword={currentUser?.canChangePassword !== false ? () => setIsChangePasswordOpen(true) : undefined}
              onLogout={handleLogout}
            />
          </div>
        )}

        {/* Screen 3: Direct Management Panel for Management Team */}
        {currentRole === "management" && (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 transition-opacity duration-200">
            <ManagementPanel
              accounts={accounts}
              onUpdateAccounts={saveToStorage}
              onBackToLanding={handleLogout}
              onSwitchRole={() => {}}
              currentUser={currentUser}
              onOpenChangePassword={currentUser?.canChangePassword !== false ? () => setIsChangePasswordOpen(true) : undefined}
              onLogout={handleLogout}
            />
          </div>
        )}

        {/* Screen 4: Direct Support Agent Panel for General Support Team */}
        {currentRole === "support" && (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 transition-opacity duration-200">
            <SupportAgentPanel
              accounts={accounts}
              onBackToLanding={handleLogout}
              onSwitchRole={() => {}}
              currentUser={currentUser}
              onOpenChangePassword={currentUser?.canChangePassword !== false ? () => setIsChangePasswordOpen(true) : undefined}
              onLogout={handleLogout}
            />
          </div>
        )}
      </div>

      {/* Quick Direct Registration Modal (Accessible from Legal Panel) */}
      {isQuickRegistrationOpen && (
        <LegalRegistrationModal
          isOpen={isQuickRegistrationOpen}
          onClose={() => setIsQuickRegistrationOpen(false)}
          onSave={handleQuickRegistrationSave}
          experts={EXPERTS}
          initialMode="initial_only"
          currentUser={currentUser}
        />
      )}

      {/* Change Password Modal (Minimalist: Lock Logo, 3 Boxes & Submit Button) */}
      {isChangePasswordOpen && (
        <ChangePasswordModal
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
          currentUser={currentUser}
          onPasswordChanged={(updated) => setCurrentUser(updated)}
        />
      )}

      {/* Logout Confirmation Modal Popup (پاپ‌آپ تایید خروج از سامانه) */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl max-w-md w-full space-y-5 text-right relative overflow-hidden"
            dir="rtl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-inner">
                  <LogOut className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    تایید خروج از حساب کاربری
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCancelLogout}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                title="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 active:scale-98 text-white font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>بله، خروج از سامانه</span>
              </button>

              <button
                type="button"
                onClick={handleCancelLogout}
                className="py-3 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs sm:text-sm transition-all cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
