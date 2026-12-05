"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { logoutAdminAction } from "@/app/actions/admin";
import { useAdminTheme } from "@/components/admin/admin-theme";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import type { PanelRole } from "@/types/database";

const MANAGER_NAV = [
  { href: "/admin/kasa", label: "Sistem & Kasa", icon: Wallet },
  { href: "/admin/randevular", label: "Tüm Randevular", icon: CalendarDays },
  { href: "/admin/berberler", label: "Berberler", icon: Users },
  { href: "/admin/hizmetler", label: "Hizmetler", icon: Scissors },
  { href: "/admin/galeri", label: "Galeri", icon: ImageIcon },
  { href: "/admin/site-icerikleri", label: "Özelleştir", icon: FileText },
  { href: "/admin/mesajlar", label: "Mesajlar", icon: Mail },
  { href: "/admin/ayarlar", label: "Ayarlar", icon: Settings },
];

const BARBER_NAV = [
  { href: "/admin/randevular", label: "Ajanda", icon: CalendarDays },
  { href: "/admin/kasa", label: "Gün Sonu", icon: Wallet },
];

export function AdminSidebar({
  panelRole = "manager",
  displayName = "Yönetici Berber",
}: {
  userEmail?: string;
  panelRole?: PanelRole;
  displayName?: string;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useAdminTheme();
  const navItems = panelRole === "manager" ? MANAGER_NAV : BARBER_NAV;

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand Logo -> goes to Customer Site (/) + Role Badge */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            aria-label="Müşteri Sitesine Git"
            title="Müşteri Sitesine Git"
            className="flex items-center gap-2.5 shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/mustafakemallogo.png"
              alt="Mustafa Kemal Hair Studio"
              className="h-10 w-auto object-contain drop-shadow-[0_1px_3px_rgba(20,22,27,0.22)]"
            />
          </Link>
          <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent truncate">
            {panelRole === "manager" ? "Sistem Paneli" : displayName}
          </span>
        </div>

        {/* Desktop Top Navigation Pills */}
        <nav
          aria-label="Admin menüsü"
          className="hidden lg:flex items-center gap-1 rounded-full bg-muted/70 p-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap",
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
        </nav>

        {/* Right Actions: Theme Toggle + Logout */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
            title={theme === "dark" ? "Açık Tema" : "Koyu Tema"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border-subtle bg-muted/60 text-ink hover:border-accent/50 transition-colors cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-accent" />
            ) : (
              <Moon className="h-4 w-4 text-ink" />
            )}
          </button>

          <form action={logoutAdminAction}>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="h-8 rounded-xl px-3 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Çıkış</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
