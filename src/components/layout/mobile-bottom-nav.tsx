"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Scissors, Image as ImageIcon, MapPin } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const MOBILE_TABS = [
  { href: "/", label: "Ana Sayfa", icon: Home, exact: true },
  { href: "/hizmetler", label: "Hizmetler", icon: Scissors },
  { href: "/galeri", label: "Galeri", icon: ImageIcon },
  { href: "/iletisim", label: "İletişim", icon: MapPin },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobil alt menü"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl bg-brand p-1.5 text-white shadow-[0_14px_34px_rgba(15,23,42,0.24)] md:hidden"
    >
      <div className="grid grid-cols-4 items-center gap-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 transition-all active:scale-95",
                active
                  ? "bg-accent text-white shadow-xs"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-[10px] font-semibold leading-none truncate max-w-full">
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
