"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Wallet,
  Users,
  CalendarDays,
  Scissors,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { PanelRole } from "@/types/database";

const MANAGER_DOCK_TABS = [
  { href: "/admin/randevular", label: "Randevu", icon: CalendarDays },
  { href: "/admin/kasa", label: "Kasa", icon: Wallet },
  { href: "/admin/berberler", label: "Berberler", icon: Users },
  { href: "/admin/hizmetler", label: "Hizmetler", icon: Scissors },
  { href: "/admin/ayarlar", label: "Ayarlar", icon: Settings },
];

const BARBER_DOCK_TABS = [
  { href: "/admin/randevular", label: "Ajanda", icon: CalendarDays },
  { href: "/admin/kasa", label: "Gün Sonu", icon: Wallet },
];

export function AdminMobileBottomNav({
  panelRole = "manager",
}: {
  panelRole?: PanelRole;
}) {
  const pathname = usePathname();
  const tabs = panelRole === "manager" ? MANAGER_DOCK_TABS : BARBER_DOCK_TABS;

  return (
    <nav
      aria-label="Admin mobil alt menü"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl border border-border-strong bg-surface/95 p-1.5 backdrop-blur-xl shadow-[0_12px_32px_rgba(15,23,42,0.14)] lg:hidden"
    >
      <div
        className={cn(
          "grid items-center gap-1",
          panelRole === "manager" ? "grid-cols-5" : "grid-cols-2"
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
