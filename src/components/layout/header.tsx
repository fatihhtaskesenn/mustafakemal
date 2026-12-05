"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Calendar,
  ArrowUpRight,
  Home,
  Scissors,
  Image as ImageIcon,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from "@/components/ui/social-icons";
import { cn } from "@/lib/utils/cn";

interface HeaderProps {
  businessName: string;
  logoPath?: string | null;
  instagramUrl?: string;
  tiktokUrl?: string;
  whatsapp?: string;
}

const NAV_LINKS = [
  { href: "/", label: "Ana Sayfa", icon: Home },
  { href: "/hizmetler", label: "Hizmetler", icon: Scissors },
  { href: "/galeri", label: "Galeri", icon: ImageIcon },
  { href: "/iletisim", label: "İletişim", icon: MapPin },
];

export function PublicHeader({
  businessName,
  instagramUrl,
  tiktokUrl,
  whatsapp,
}: HeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const igHref =
    instagramUrl || "https://www.instagram.com/mustafakemal_hairstudio/";
  const tiktokHref =
    tiktokUrl || "https://www.tiktok.com/@mustafakemal_hairstudio";
  const waDigits = (whatsapp || "905377902422").replace(/\D/g, "");
  const waHref = `https://wa.me/${waDigits}`;

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <>
      <header
        aria-label={businessName}
        className="relative z-40 bg-transparent"
      >
      <div className="mx-auto flex h-24 max-w-7xl items-center justify-between gap-6 px-4 sm:px-8">
        <nav
          aria-label="Ana menü"
          className="hidden md:flex items-center gap-1.5 rounded-2xl border border-accent/25 bg-surface/55 p-1.5 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.28)]"
        >
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-5 py-2.5 text-[15px] lg:text-base font-semibold tracking-wide transition-all whitespace-nowrap",
                  active
                    ? "bg-gradient-to-r from-brand to-[#962036] text-white border border-accent/40 shadow-[0_4px_14px_rgba(216,167,74,0.18)]"
                    : "text-ink-secondary hover:bg-white/8 hover:text-ink border border-transparent"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-accent" : "text-ink-muted"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex shrink-0 items-center justify-end gap-2.5">
          <a
            href={igHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            title="Instagram"
            className="inline-flex h-12 w-12 items-center justify-center rounded-md border border-[#DD2A7B]/25 bg-surface text-ink hover:border-[#DD2A7B]/55 hover:bg-[#DD2A7B]/5 transition-colors"
          >
            <InstagramIcon className="h-6 w-6" />
          </a>
          <a
            href={tiktokHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="TikTok"
            title="TikTok"
            className="inline-flex h-12 w-12 items-center justify-center rounded-md border border-border-subtle bg-surface text-ink hover:border-[#FE2C55]/45 hover:bg-[#25F4EE]/5 transition-colors"
          >
            <TikTokIcon className="h-6 w-6" />
          </a>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp"
            title="WhatsApp"
            className="inline-flex h-12 w-12 items-center justify-center rounded-md border border-[#25D366]/30 bg-surface text-ink hover:border-[#25D366]/60 hover:bg-[#25D366]/5 transition-colors"
          >
            <WhatsAppIcon className="h-6 w-6" />
          </a>
          <Link href="/iletisim">
            <Button size="lg" className="h-12 px-7 text-base font-semibold">
              <MapPin className="h-4 w-4" />
              Bize Ulaşın
            </Button>
          </Link>
        </div>

        <div className="flex w-full items-center justify-between md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Menüyü kapat" : "Menüyü aç"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border-subtle bg-surface text-ink cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <div className="flex items-center gap-1.5">
            <a
              href={igHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#DD2A7B]/25 bg-surface text-ink hover:border-[#DD2A7B]/55 transition-colors"
            >
              <InstagramIcon className="h-5 w-5" />
            </a>
            <a
              href={tiktokHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border-subtle bg-surface text-ink hover:border-[#FE2C55]/45 transition-colors"
            >
              <TikTokIcon className="h-5 w-5" />
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#25D366]/30 bg-surface text-ink hover:border-[#25D366]/60 transition-colors"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
            <Link href="/iletisim">
              <Button size="md" className="font-semibold">
                <MapPin className="h-4 w-4" />
                İletişim
              </Button>
            </Link>
          </div>
        </div>
      </div>

      </header>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobil menü"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-canvas px-6 py-6 md:hidden"
        >
          <div className="flex items-center justify-between">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              aria-label={businessName}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/media/mustafakemallogo.png"
                alt={businessName}
                className="h-11 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Menüyü kapat"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink shadow-xs cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav
            aria-label="Mobil menü linkleri"
            className="flex flex-col items-center justify-center gap-5 my-auto"
          >
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "font-display text-3xl font-semibold tracking-tight transition-colors py-1",
                    active
                      ? "text-ink underline underline-offset-8 decoration-accent decoration-2"
                      : "text-ink-secondary hover:text-ink"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="space-y-3 border-t border-border-subtle pt-5">
            <Link
              href="/iletisim"
              onClick={() => setMobileOpen(false)}
              className="block"
            >
              <Button size="lg" className="w-full h-12 text-base font-semibold">
                <MapPin className="h-4 w-4" />
                Bize Ulaşın
              </Button>
            </Link>
            <div className="grid grid-cols-3 gap-2">
              <a
                href={igHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface py-2.5 text-xs font-medium text-ink hover:border-border-strong transition-colors"
              >
                <InstagramIcon className="h-4 w-4 text-accent" />
                <span>Instagram</span>
                <ArrowUpRight className="h-3 w-3 text-ink-muted" />
              </a>
              <a
                href={tiktokHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface py-2.5 text-xs font-medium text-ink hover:border-border-strong transition-colors"
              >
                <TikTokIcon className="h-4 w-4 text-accent" />
                <span>TikTok</span>
                <ArrowUpRight className="h-3 w-3 text-ink-muted" />
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface py-2.5 text-xs font-medium text-ink hover:border-border-strong transition-colors"
              >
                <WhatsAppIcon className="h-4 w-4 text-accent" />
                <span>WhatsApp</span>
                <ArrowUpRight className="h-3 w-3 text-ink-muted" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
