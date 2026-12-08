"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Scissors,
  Image as ImageIcon,
  FileText,
  Mail,
  Settings,
  LogOut,
  Wallet,
  Users,
  Sun,
  Moon,
  ShieldCheck,
  User,
  Globe,
  ChevronDown,
} from "lucide-react";
import {
  logoutAdminAction,
  switchManagerModeAction,
} from "@/app/actions/admin";
import { useAdminTheme } from "@/components/admin/admin-theme";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import type { PanelRole } from "@/types/database";
import type { ManagerMode } from "@/lib/auth/admin";

const MANAGER_MAIN_NAV = [
  { href: "/admin/randevular", label: "Randevular", icon: CalendarDays },
  { href: "/admin/kasa", label: "Geçmiş & Kasa", icon: Wallet },
  { href: "/admin/berberler", label: "Berberler", icon: Users },
];

const SITE_SUB_NAV = [
  { href: "/admin/hizmetler", label: "Hizmetler", icon: Scissors },
  { href: "/admin/galeri", label: "Galeri", icon: ImageIcon },
  { href: "/admin/site-icerikleri", label: "Siteyi Özelleştir", icon: FileText },
  { href: "/admin/mesajlar", label: "Mesajlar", icon: Mail },
  { href: "/admin/ayarlar", label: "Ayarlar", icon: Settings },
];

const KASA_NAV = [
  { href: "/admin/kasa", label: "Günlük Kasa", icon: Wallet },
];

const BARBER_NAV = [
  { href: "/admin/randevular", label: "Ajanda", icon: CalendarDays },
  { href: "/admin/kasa", label: "Gün Sonu", icon: Wallet },
  { href: "/admin/musteriler", label: "Müşteriler", icon: Users },
];

export function AdminSidebar({
  panelRole = "manager",
  displayName = "Yönetici Berber",
  canSwitchMode = false,
  managerMode = "management",
}: {
  userEmail?: string;
  panelRole?: PanelRole;
  displayName?: string;
  canSwitchMode?: boolean;
  managerMode?: ManagerMode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();
  const [switching, setSwitching] = useState(false);
  const [optimisticMode, setOptimisticMode] = useState<ManagerMode | null>(
    null
  );
  const activeMode = optimisticMode ?? managerMode;
  const [siteMenuOpen, setSiteMenuOpen] = useState(false);
  const siteMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOptimisticMode(null);
  }, [managerMode]);

  useEffect(() => {
    if (!siteMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        siteMenuRef.current &&
        !siteMenuRef.current.contains(e.target as Node)
      ) {
        setSiteMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onClickOutside);
    return () => window.removeEventListener("mousedown", onClickOutside);
  }, [siteMenuOpen]);

  const handleModeSwitch = async (nextMode: ManagerMode) => {
    if (switching || activeMode === nextMode) return;
    setSwitching(true);
    setOptimisticMode(nextMode);
    const res = await switchManagerModeAction(nextMode);
    if (!res.success) {
      setOptimisticMode(null);
      setSwitching(false);
      router.push("/admin/login");
      router.refresh();
      return;
    }
    const needsRedirect =
      nextMode === "barber" &&
      pathname !== "/admin/randevular" &&
      pathname !== "/admin/kasa" &&
      pathname !== "/admin/musteriler";

    React.startTransition(() => {
      if (needsRedirect) {
        router.push("/admin/randevular");
      }
      router.refresh();
    });
    setSwitching(false);
  };
  const navItems =
    panelRole === "manager"
      ? MANAGER_MAIN_NAV
      : panelRole === "kasa"
        ? KASA_NAV
        : BARBER_NAV;

  const isSiteRouteActive = SITE_SUB_NAV.some((item) =>
    pathname.startsWith(item.href)
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface/98 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-1.5 sm:gap-3 px-2.5 sm:px-6 lg:px-8">
        {/* Brand Logo -> goes to Customer Site (/) + Role Badge */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <Link
            href="/"
            aria-label="Müşteri Sitesine Git"
            title="Müşteri Sitesine Git"
            className="flex items-center shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/mustafakemallogo.png"
              alt="Mustafa Kemal Hair Studio"
              className="h-8 sm:h-9 w-auto object-contain drop-shadow-[0_1px_3px_rgba(20,22,27,0.22)]"
            />
          </Link>
          <span
            className={cn(
              "items-center rounded-full bg-accent-soft px-2 sm:px-2.5 py-0.5 text-[10.5px] sm:text-[11px] font-semibold text-accent whitespace-nowrap max-w-[120px] truncate",
              canSwitchMode
                ? "hidden sm:inline-flex lg:hidden xl:inline-flex"
                : "inline-flex lg:hidden xl:inline-flex"
            )}
          >
            {panelRole === "manager"
              ? "Yönetici Berber"
              : panelRole === "kasa"
                ? "Günlük Kasa"
                : displayName}
          </span>
        </div>

        {/* Desktop Top Navigation Pills */}
        <nav
          aria-label="Admin menüsü"
          className="hidden lg:flex items-center justify-center"
        >
          <div className="flex items-center gap-1 rounded-full bg-muted/70 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap",
                    active
                      ? "bg-brand text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink hover:bg-surface/70"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {panelRole === "manager" && (
              <div ref={siteMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSiteMenuOpen((v) => !v)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer",
                    isSiteRouteActive || siteMenuOpen
                      ? "bg-brand text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink hover:bg-surface/70"
                  )}
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span>Site</span>
                  <ChevronDown
                    className={cn(
                      "h-3 w-3 transition-transform",
                      siteMenuOpen && "rotate-180"
                    )}
                  />
                </button>

                {siteMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-border-subtle bg-surface p-1.5 shadow-xl z-50">
                    {SITE_SUB_NAV.map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive = pathname.startsWith(sub.href);
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          onClick={() => setSiteMenuOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                            subActive
                              ? "bg-brand text-white"
                              : "text-ink-secondary hover:bg-muted/70 hover:text-ink"
                          )}
                        >
                          <SubIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{sub.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Right Actions: Mode Switcher (Manager Only) + Theme Toggle + Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canSwitchMode && (
            <div className="inline-flex items-center rounded-xl border border-border-subtle bg-muted/70 p-0.5">
              <button
                type="button"
                disabled={switching}
                onClick={() => handleModeSwitch("management")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 text-[10.5px] sm:text-[11px] font-semibold transition-all cursor-pointer",
                  activeMode === "management"
                    ? "bg-brand text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                )}
              >
                <ShieldCheck className="h-3 w-3 shrink-0" />
                <span>Yönetim</span>
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleModeSwitch("barber")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 text-[10.5px] sm:text-[11px] font-semibold transition-all cursor-pointer",
                  activeMode === "barber"
                    ? "bg-accent text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                )}
              >
                <User className="h-3 w-3 shrink-0" />
                <span>Berber</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
            title={theme === "dark" ? "Açık Tema" : "Koyu Tema"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-muted/60 text-ink hover:border-accent/50 transition-colors cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-accent" />
            ) : (
              <Moon className="h-4 w-4 text-ink" />
            )}
          </button>

          <form action={logoutAdminAction} className="shrink-0">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="h-8 rounded-xl px-2 sm:px-3 text-[11px] sm:text-xs"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Çıkış</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
