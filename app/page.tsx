"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import { LogOut, X } from "lucide-react";
import { LegalAccount, parseWallexCsv, consolidateLegalAccounts } from "@/lib/mockData";
import { AuthUser, getCurrentUser, logoutUser } from "@/lib/auth";
import LandingPage from "@/components/LandingPage";
import LegalSpecialistPanel from "@/components/LegalSpecialistPanel";
import ManagementPanel from "@/components/ManagementPanel";
import SupportAgentPanel from "@/components/SupportAgentPanel";
import LegalRegistrationModal from "@/components/LegalRegistrationModal";
import ChangePasswordModal from "@/components/ChangePasswordModal";

const EXPERTS = ["آیگین صدیق", "غزل خدائی", "اسما فاضلی", "امیرعلی حقیقت"];

export default function Home() {
  const [currentRole, setCurrentRole] = useState<"landing" | "specialist" | "management" | "support">("landing");
  const [accounts, setAccounts] = useState<LegalAccount[]>([]);
  const [isClient, setIsClient] = useState(false);

  // Authentication & Security State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  // Quick Direct Registration modal trigger
  const [isQuickRegistrationOpen, setIsQuickRegistrationOpen] = useState(false);

  useEffect(() => {
    // 1. Dark Mode initialization
    const storedDark = localStorage.getItem("wallex_dark_mode");
    const isDark = storedDark === "true";
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // 2. Authentication user restore
    const activeUser = getCurrentUser();
    if (activeUser) {
      setCurrentUser(activeUser);
      setCurrentRole(activeUser.role);
    } else {
      setCurrentRole("landing");
    }

    // 3. Accounts data restore (Loads existing records, falls back to prior sessions or CSV database)
    const storageKey = "wallex_legal_accounts_v5_clean";
    const stored = localStorage.getItem(storageKey);
    let loadedAccounts: LegalAccount[] = [];
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          loadedAccounts = parsed;
        }
      } catch {
        loadedAccounts = [];
      }
    }

    // If empty in current storage key, check prior localStorage keys
    if (loadedAccounts.length === 0) {
      const priorKeys = [
        "wallex_legal_accounts",
        "wallex_legal_accounts_v4",
        "wallex_legal_accounts_v3",
        "wallex_legal_accounts_v2",
        "wallex_legal_accounts_v1"
      ];
      for (const key of priorKeys) {
        const raw = localStorage.getItem(key);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
              loadedAccounts = parsed;
              break;
            }
          } catch {
            // continue
          }
        }
      }
    }

    // If still empty, restore from the full official Wallex corporate database CSV
    if (loadedAccounts.length === 0) {
      loadedAccounts = parseWallexCsv();
    }

    const uniqueAccounts = consolidateLegalAccounts(loadedAccounts);
    setAccounts(uniqueAccounts);
    localStorage.setItem(storageKey, JSON.stringify(uniqueAccounts));
    setIsClient(true);
  }, []);

  const saveToStorage = (updatedList: LegalAccount[]) => {
    const consolidated = consolidateLegalAccounts(updatedList);
    setAccounts(consolidated);
    localStorage.setItem("wallex_legal_accounts_v5_clean", JSON.stringify(consolidated));
  };

  // Direct login without intermediate role selection screen:
  // Role is automatically determined by credentials!
  const handleLoginSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    if (user.role === "specialist") {
      setCurrentRole("specialist");
    } else if (user.role === "management") {
      setCurrentRole("management");
    } else if (user.role === "support") {
      setCurrentRole("support");
    } else {
      setCurrentRole("specialist");
    }
  };

  // Logout Confirmation Modal State
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleRequestLogout = () => {
    setIsLogoutModalOpen(true);
  };

  const handleConfirmLogout = () => {
    setIsLogoutModalOpen(false);
    logoutUser();
    setCurrentUser(null);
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

  if (!isClient) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center text-slate-800 dark:text-slate-100 p-8 transition-colors duration-200">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="font-sans text-base font-semibold">در حال بارگزاری سامانه احراز هویت حقوقی والکس...</p>
      </div>
    );
  }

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
        <AnimatePresence mode="wait">
          {/* Screen 1: Minimalist Login Entry */}
          {currentRole === "landing" && (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-1"
            >
              <LandingPage onLoginSuccess={handleLoginSuccess} />
            </motion.div>
          )}

          {/* Screen 2: Direct Legal Specialist Panel for Legal Team */}
          {currentRole === "specialist" && (
            <motion.div
              key="specialist"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6"
            >
              <LegalSpecialistPanel
                accounts={accounts}
                onUpdateAccounts={saveToStorage}
                onBackToLanding={handleLogout}
                onSwitchRole={() => {}}
                currentUser={currentUser}
                onOpenChangePassword={currentUser?.canChangePassword !== false ? () => setIsChangePasswordOpen(true) : undefined}
                onLogout={handleLogout}
              />
            </motion.div>
          )}

          {/* Screen 3: Direct Management Panel for Management Team */}
          {currentRole === "management" && (
            <motion.div
              key="management"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6"
            >
              <ManagementPanel
                accounts={accounts}
                onUpdateAccounts={saveToStorage}
                onBackToLanding={handleLogout}
                onSwitchRole={() => {}}
                currentUser={currentUser}
                onOpenChangePassword={currentUser?.canChangePassword !== false ? () => setIsChangePasswordOpen(true) : undefined}
                onLogout={handleLogout}
              />
            </motion.div>
          )}

          {/* Screen 4: Direct Support Agent Panel for General Support Team */}
          {currentRole === "support" && (
            <motion.div
              key="support"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6"
            >
              <SupportAgentPanel
                accounts={accounts}
                onBackToLanding={handleLogout}
                onSwitchRole={() => {}}
                currentUser={currentUser}
                onOpenChangePassword={currentUser?.canChangePassword !== false ? () => setIsChangePasswordOpen(true) : undefined}
                onLogout={handleLogout}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Quick Direct Registration Modal (Accessible from Legal Panel) */}
      <LegalRegistrationModal
        isOpen={isQuickRegistrationOpen}
        onClose={() => setIsQuickRegistrationOpen(false)}
        onSave={handleQuickRegistrationSave}
        experts={EXPERTS}
        initialMode="initial_only"
        currentUser={currentUser}
      />

      {/* Change Password Modal (Minimalist: Lock Logo, 3 Boxes & Submit Button) */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        currentUser={currentUser}
        onPasswordChanged={(updated) => setCurrentUser(updated)}
      />

      {/* Logout Confirmation Modal Popup (پاپ‌آپ تایید خروج از سامانه) */}
      <AnimatePresence>
        {isLogoutModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.15 }}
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
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
