import Link from "next/link";
import { MapPin, Phone, Clock } from "lucide-react";
import {
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from "@/components/ui/social-icons";
import type { BusinessSettings } from "@/types/database";
import { DAY_LABELS_TR, DAY_ORDER } from "@/lib/utils/format";
import { getStoragePublicUrl } from "@/lib/supabase/config";

interface FooterProps {
  settings: BusinessSettings;
}

export function PublicFooter({ settings }: FooterProps) {
  const logoUrl =
    getStoragePublicUrl(settings.logo_path) ?? "/media/mustafakemallogo.png";

  return (
    <footer className="mt-auto border-t border-border-subtle bg-muted/60">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-4 md:col-span-1">
            <Link
              href="/"
              aria-label={settings.business_name}
              className="inline-block"
            >
              {logoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={logoUrl}
                  alt={settings.business_name}
                  className="h-12 w-auto object-contain"
                />
              ) : (
                <span className="font-display text-xl font-bold text-ink">
                  {settings.business_name}
                </span>
              )}
            </Link>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {settings.footer_text || settings.description}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-ink">
              Sayfalar
            </h4>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link href="/" className="hover:text-ink transition-colors">
                  Ana Sayfa
                </Link>
              </li>
              <li>
                <Link
                  href="/hizmetler"
                  className="hover:text-ink transition-colors"
                >
                  Hizmetler & Fiyatlar
                </Link>
              </li>
              <li>
                <Link
                  href="/galeri"
                  className="hover:text-ink transition-colors"
                >
                  Galeri
                </Link>
              </li>
              <li>
                <Link
                  href="/iletisim"
                  className="hover:text-ink transition-colors font-medium text-ink"
                >
                  İletişim
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-ink">
              İletişim
            </h4>
            <ul className="space-y-2.5 text-sm text-ink-secondary">
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-accent" />
                <span>{settings.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-accent" />
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                  className="hover:text-ink transition-colors"
                >
                  {settings.phone}
                </a>
              </li>
              {settings.instagram && (
                <li className="flex items-center gap-2">
                  <InstagramIcon className="h-4 w-4 shrink-0" />
                  <a
                    href={settings.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-ink transition-colors"
                  >
                    Instagram
                  </a>
                </li>
              )}
              {settings.tiktok && (
                <li className="flex items-center gap-2">
                  <TikTokIcon className="h-4 w-4 shrink-0 text-ink" />
                  <a
                    href={settings.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-ink transition-colors"
                  >
                    TikTok
                  </a>
                </li>
              )}
              {settings.whatsapp && (
                <li className="flex items-center gap-2">
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <a
                    href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-ink transition-colors"
                  >
                    WhatsApp
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-ink">
              <Clock className="h-4 w-4 text-accent" />
              Çalışma Saatleri
            </h4>
            <ul className="space-y-1 text-xs text-ink-secondary">
              {DAY_ORDER.map((dayKey) => {
                const day = settings.working_hours[dayKey];
                return (
                  <li
                    key={dayKey}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>{DAY_LABELS_TR[dayKey]}</span>
                    <span className="font-medium text-ink">
                      {day?.is_open ? `${day.open} - ${day.close}` : "Kapalı"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-6 border-t border-border-subtle pt-8 text-xs text-ink-muted sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.business_name}. Tüm hakları
            saklıdır.
          </p>

          <a
            href="https://stonecouper.com"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col items-center sm:items-end gap-2 text-ink-secondary transition-colors hover:text-ink"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/stonecouper.png"
              alt="Stone Couper"
              className="h-32 sm:h-36 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="flex items-center gap-1.5 text-[11px] tracking-wide">
              <span>tarafından geliştirilmiştir</span>
              <span className="text-border-strong">•</span>
              <span className="font-medium text-ink group-hover:underline">
                stonecouper.com
              </span>
            </div>
          </a>
        </div>
      </div>
    </footer>
  );
}
