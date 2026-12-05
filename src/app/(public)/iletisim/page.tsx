import type { Metadata } from "next";
import {
  MapPin,
  Phone,
  Clock,
  ExternalLink,
} from "lucide-react";
import {
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from "@/components/ui/social-icons";
import { getBusinessSettings } from "@/lib/data/public";
import { Card, CardContent } from "@/components/ui/card";
import { ContactForm } from "@/components/public/contact-form";
import { DAY_LABELS_TR, DAY_ORDER } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "İletişim",
  description: "Adres, telefon, çalışma saatleri ve iletişim formu.",
};

export default async function ContactPage() {
  const { settings } = await getBusinessSettings();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl space-y-3 mb-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Bize Ulaşın
        </p>
        <h1 className="font-display text-4xl font-bold text-ink sm:text-5xl">
          İletişim
        </h1>
        <p className="text-base text-ink-secondary">
          Sorularınız, özel talepleriniz veya yol tarifi için bizimle doğrudan
          iletişime geçebilirsiniz.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <CardContent className="p-6 space-y-5">
              <h2 className="font-display text-2xl font-semibold text-ink">
                İşletme Bilgileri
              </h2>
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-accent shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-ink">Adres</p>
                    <p className="text-ink-secondary">{settings.address}</p>
                    {settings.maps_url && (
                      <a
                        href={settings.maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                      >
                        Google Maps&apos;te Aç
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="h-5 w-5 text-accent shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-ink">Telefon</p>
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                      className="text-ink-secondary hover:text-ink"
                    >
                      {settings.phone}
                    </a>
                  </div>
                </div>

                {settings.whatsapp && (
                  <div className="flex items-start gap-3">
                    <WhatsAppIcon className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-ink">WhatsApp</p>
                      <a
                        href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ink-secondary hover:text-ink"
                      >
                        WhatsApp ile Mesaj Gönder
                      </a>
                    </div>
                  </div>
                )}

                {settings.instagram && (
                  <div className="flex items-start gap-3">
                    <InstagramIcon className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-ink">Instagram</p>
                      <a
                        href={settings.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ink-secondary hover:text-ink"
                      >
                        Profili Ziyaret Et
                      </a>
                    </div>
                  </div>
                )}

                {settings.tiktok && (
                  <div className="flex items-start gap-3">
                    <TikTokIcon className="h-5 w-5 shrink-0 mt-0.5 text-ink" />
                    <div>
                      <p className="font-medium text-ink">TikTok</p>
                      <a
                        href={settings.tiktok}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ink-secondary hover:text-ink"
                      >
                        Profili Ziyaret Et
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-accent" />
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Çalışma Saatleri
                </h2>
              </div>
              <ul className="divide-y divide-border-subtle text-sm">
                {DAY_ORDER.map((dayKey) => {
                  const day = settings.working_hours[dayKey];
                  return (
                    <li
                      key={dayKey}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="text-ink-secondary">
                        {DAY_LABELS_TR[dayKey]}
                      </span>
                      <span className="font-medium text-ink">
                        {day?.is_open
                          ? `${day.open} – ${day.close}`
                          : "Kapalı"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card>
            <CardContent className="p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Mesaj Gönderin
                </h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Formu doldurun, mesajınız doğrudan yönetim panelimize iletilsin.
                </p>
              </div>
              <ContactForm />
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-accent" />
              <h2 className="font-display text-xl font-semibold text-ink">
                Dükkan Konumu — {settings.business_name}
              </h2>
            </div>
            {settings.maps_url && (
              <a
                href={settings.maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
              >
                Yol Tarifi Al
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <div className="aspect-[16/9] sm:aspect-[21/9] w-full bg-muted flex items-center justify-center">
            {settings.maps_url ? (
              <iframe
                src={
                  settings.maps_url.includes("output=embed") ||
                  settings.maps_url.includes("/maps/embed")
                    ? settings.maps_url
                    : "https://maps.google.com/maps?q=37.0788943,37.3246573&z=17&iwloc=near&output=embed"
                }
                title={`${settings.business_name} Konumu`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
                allowFullScreen
              />
            ) : (
              <p className="text-sm text-ink-muted">
                Harita konumu henüz eklenmedi.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
