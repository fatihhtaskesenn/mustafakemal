"use client";

import React, { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils/cn";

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
}: {
  children: React.ReactNode;
}) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot
  );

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
      <div
        className={cn(
          "min-h-screen flex flex-col transition-colors duration-200",
          theme === "light" ? "admin-light" : "bg-transparent"
        )}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}
