"use client";

export type RoleType = "specialist" | "management" | "support";

export interface AuthUser {
  username: string;
  displayUsername: string;
  fullName: string;
  role: RoleType;
  title: string;
  avatarInitial: string;
  canChangePassword?: boolean;
  lastPasswordChange?: string;
  mustChangePassword?: boolean;
}

// Keep bearer session token strictly in memory (never in localStorage/sessionStorage)
let inMemorySessionToken: string | null = null;

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Requested-With": "wallex-legal",
    ...(extra || {}),
  };
  if (inMemorySessionToken) {
    headers["Authorization"] = `Bearer ${inMemorySessionToken}`;
  }
  return headers;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "include",
      headers: getAuthHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.authenticated && data?.user) {
      return data.user as AuthUser;
    }
    return null;
  } catch {
    return null;
  }
}

export async function authenticateUser(
  usernameInput: string,
  passwordInput: string
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        username: usernameInput,
        password: passwordInput,
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data?.user) {
      return {
        success: false,
        error: data?.error || "نام کاربری یا رمز عبور اشتباه است.",
      };
    }

    if (typeof data.token === "string" && data.token) {
      inMemorySessionToken = data.token;
    }
    return { success: true, user: data.user as AuthUser };
  } catch {
    return {
      success: false,
      error: "خطا در برقراری ارتباط با سرور. لطفاً مجدداً تلاش کنید.",
    };
  }
}

export async function changeUserPassword(
  _username: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  try {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || "خطا در تغییر رمز عبور.",
      };
    }
    return { success: true, user: data.user as AuthUser | undefined };
  } catch {
    return {
      success: false,
      error: "خطا در برقراری ارتباط با سرور. لطفاً مجدداً تلاش کنید.",
    };
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders(),
    });
  } catch {
    // Clear in-memory session even if network fails
  } finally {
    inMemorySessionToken = null;
  }
}
