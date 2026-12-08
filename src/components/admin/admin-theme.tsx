"use client";

import React, { createContext, useCallback, useContext, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils/cn";
import type { ManagerMode } from "@/lib/auth/admin";

export type AdminTheme = "dark" | "light";

const STORAGE_KEY = "mk_admin_theme";
const THEME_EVENT = "mk-admin-theme-change";

interface AdminThemeContextValue {
  theme: AdminTheme;
  toggleTheme: () => void;
}

const AdminThemeContext = createContext<AdminThemeContextValue>({
  theme: "dark",
  toggleTheme: () => {},
});

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}

interface ManagerModeContextValue {
  activeMode: ManagerMode;
  setActiveMode: (mode: ManagerMode) => void;
  canSwitchMode: boolean;
}

const ManagerModeContext = createContext<ManagerModeContextValue>({
  activeMode: "management",
  setActiveMode: () => {},
  canSwitchMode: false,
});

export function useManagerMode() {
  return useContext(ManagerModeContext);
}

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): AdminTheme {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function getServerSnapshot(): AdminTheme {
  return "dark";
}

export function AdminThemeProvider({
  children,
  initialManagerMode = "management",
  canSwitchMode = false,
}: {
  children: React.ReactNode;
  initialManagerMode?: ManagerMode;
  canSwitchMode?: boolean;
}) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot
  );
  const [activeMode, setActiveMode] = useState<ManagerMode>(initialManagerMode);

  const toggleTheme = useCallback(() => {
    const next: AdminTheme = getThemeSnapshot() === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(THEME_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <AdminThemeContext.Provider value={{ theme, toggleTheme }}>
      <ManagerModeContext.Provider
        value={{ activeMode, setActiveMode, canSwitchMode }}
      >
        <div
          className={cn(
            "min-h-screen flex flex-col transition-colors duration-200",
            theme === "light" ? "admin-light" : "bg-transparent"
          )}
        >
          {children}
        </div>
      </ManagerModeContext.Provider>
    </AdminThemeContext.Provider>
  );
}
