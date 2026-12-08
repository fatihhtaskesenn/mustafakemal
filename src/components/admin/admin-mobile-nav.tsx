"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Wallet,
  Users,
  CalendarDays,
  Scissors,
  Settings,
  Image as ImageIcon,
  FileText,
  Mail,
  Globe,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useManagerMode } from "./admin-theme";
import type { PanelRole } from "@/types/database";

const MANAGER_DOCK_TABS = [
  { href: "/admin/randevular", label: "Randevu", icon: CalendarDays },
  { href: "/admin/kasa", label: "Kasa", icon: Wallet },
  { href: "/admin/berberler", label: "Berberler", icon: Users },
];

const SITE_SUB_TABS = [
  { href: "/admin/hizmetler", label: "Hizmetler", icon: Scissors },
  { href: "/admin/galeri", label: "Galeri", icon: ImageIcon },
  { href: "/admin/site-icerikleri", label: "Özelleştir", icon: FileText },
  { href: "/admin/mesajlar", label: "Mesajlar", icon: Mail },
  { href: "/admin/ayarlar", label: "Ayarlar", icon: Settings },
];

const KASA_DOCK_TABS = [
  { href: "/admin/kasa", label: "Günlük Kasa", icon: Wallet },
];

const BARBER_DOCK_TABS = [
  { href: "/admin/randevular", label: "Ajanda", icon: CalendarDays },
  { href: "/admin/kasa", label: "Gün Sonu", icon: Wallet },
  { href: "/admin/musteriler", label: "Müşteriler", icon: Users },
];

export function AdminMobileBottomNav({
  panelRole = "manager",
}: {
  panelRole?: PanelRole;
}) {
  const pathname = usePathname();
  const [siteOpen, setSiteOpen] = useState(false);
  const { activeMode, canSwitchMode } = useManagerMode();
  const effectiveRole: PanelRole = canSwitchMode
    ? activeMode === "barber"
      ? "barber"
      : "manager"
    : panelRole;

  const isSiteActive = SITE_SUB_TABS.some((t) => pathname.startsWith(t.href));

  if (effectiveRole !== "manager") {
    const tabs = effectiveRole === "kasa" ? KASA_DOCK_TABS : BARBER_DOCK_TABS;
    return (
      <nav
        aria-label="Admin mobil alt menü"
        className="fixed inset-x-3 bottom-[calc(0.65rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-border-strong bg-surface p-1.5 shadow-lg lg:hidden"
      >
        <div
          className={cn(
            "grid items-center gap-1",
            effectiveRole === "kasa" ? "grid-cols-1" : "grid-cols-3"
          )}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-[10px] font-semibold transition-all active:scale-95",
                  active
                    ? "bg-brand text-white shadow-xs"
                    : "text-ink-secondary hover:bg-muted/70 hover:text-ink"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <>
      {siteOpen && (
        <div className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-2xl border border-border-strong bg-surface p-2 shadow-2xl lg:hidden">
          <div className="flex items-center justify-between px-2 pb-1.5 mb-1 border-b border-border-subtle">
            <span className="text-xs font-bold text-ink">Site Yönetimi</span>
            <button
              type="button"
              onClick={() => setSiteOpen(false)}
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SITE_SUB_TABS.map((sub) => {
              const SubIcon = sub.icon;
              const active = pathname.startsWith(sub.href);
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  onClick={() => setSiteOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors",
                    active
                      ? "bg-brand text-white"
                      : "bg-muted/60 text-ink-secondary hover:text-ink"
                  )}
                >
                  <SubIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{sub.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <nav
        aria-label="Admin mobil alt menü"
        className="fixed inset-x-3 bottom-[calc(0.65rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-border-strong bg-surface p-1.5 shadow-lg lg:hidden"
      >
        <div className="grid grid-cols-4 items-center gap-1">
          {MANAGER_DOCK_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                onClick={() => setSiteOpen(false)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-[10px] font-semibold transition-all active:scale-95",
                  active
                    ? "bg-brand text-white shadow-xs"
                    : "text-ink-secondary hover:bg-muted/70 hover:text-ink"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSiteOpen((v) => !v)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-[10px] font-semibold transition-all active:scale-95 cursor-pointer",
              isSiteActive || siteOpen
                ? "bg-brand text-white shadow-xs"
                : "text-ink-secondary hover:bg-muted/70 hover:text-ink"
            )}
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span className="truncate max-w-full">Site</span>
          </button>
        </div>
      </nav>
    </>
  );
}
