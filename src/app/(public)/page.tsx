import Link from "next/link";
import {
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IntroHeroVideo } from "@/components/public/intro-hero-video";
import { InstagramReelsSection } from "@/components/public/instagram-reels-section";
import { GalleryFilmstrip } from "@/components/public/gallery-filmstrip";
import { getLatestInstagramReels } from "@/lib/data/instagram";
import {
  getBusinessSettings,
  getVisibleGalleryImages,
} from "@/lib/data/public";
import { DAY_LABELS_TR, DAY_ORDER } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ settings }, gallery] = await Promise.all([
    getBusinessSettings(),
    getVisibleGalleryImages(),
  ]);
  const reels = await getLatestInstagramReels(4, settings.reel_urls);

  return (
    <div>
      {/* Full-width Intro Video directly under Navbar */}
      <IntroHeroVideo />

      {/* Hero Text, Reels & CTA Section */}
      <section className="border-b border-border-subtle bg-transparent">
        <div className="mx-auto max-w-6xl px-4 pt-4 pb-16 sm:px-6 md:pt-6 md:pb-20 space-y-10">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="font-[family-name:var(--font-script)] text-5xl font-bold leading-[1.15] text-ink sm:text-6xl lg:text-7xl">
              {settings.hero_title}
            </h1>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 items-stretch">
            {/* Phone Mockup for Reels Video */}
            <div className="lg:col-span-4 flex items-center justify-center">
              <div className="relative w-full max-w-[290px] rounded-[2.75rem] bg-[#141418] p-2.5 sm:p-3 shadow-[0_28px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/15">
                {/* Side hardware buttons */}
                <span
                  aria-hidden="true"
                  className="absolute -left-[3px] top-24 h-8 w-[3px] rounded-l-sm bg-white/20"
                />
                <span
                  aria-hidden="true"
                  className="absolute -left-[3px] top-36 h-11 w-[3px] rounded-l-sm bg-white/20"
                />
                <span
                  aria-hidden="true"
                  className="absolute -right-[3px] top-28 h-12 w-[3px] rounded-r-sm bg-white/20"
                />

                {/* Phone Screen */}
                <div className="relative overflow-hidden rounded-[2.15rem] bg-black">
                  {/* Dynamic Island */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-1/2 z-20 flex h-5 w-20 -translate-x-1/2 items-center justify-end rounded-full bg-black/90 pr-2 ring-1 ring-white/10"
                  >
                    <span className="h-2 w-2 rounded-full bg-[#1a2238] ring-1 ring-white/15" />
                  </div>

                  <InstagramReelsSection
                    reels={reels.slice(0, 1)}
                    instagramUrl={settings.instagram}
                  />

                  {/* Home Indicator */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2 left-1/2 z-20 h-1 w-24 -translate-x-1/2 rounded-full bg-white/55"
                  />
                </div>
              </div>
            </div>

            {/* Tablet Mockup for Map */}
            <div className="lg:col-span-8 flex flex-col gap-3">
              <div className="flex flex-wrap items-end justify-between gap-2 px-1">
                <div className="space-y-0.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink leading-tight">
                    Neredeyiz?
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    İbrahimli, 35003 Cd. Cadde Bostan Sitesi No: 14/6 — Şehitkamil / Gaziantep
                  </p>
                </div>
                {settings.maps_url && (
                  <a
                    href={settings.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
                  >
                    Yol Tarifi Al →
                  </a>
                )}
              </div>

              <div className="relative flex flex-1 flex-col rounded-[2rem] bg-[#141418] p-3 sm:p-3.5 shadow-[0_28px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/15 min-h-[360px]">
                {/* Tablet Top Camera */}
                <div
                  aria-hidden="true"
                  className="mb-2 flex items-center justify-center"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
                </div>

                {/* Tablet Screen */}
                <div className="relative flex-1 overflow-hidden rounded-[1.35rem] bg-black">
                  <iframe
                    src={
                      settings.maps_url &&
                      (settings.maps_url.includes("output=embed") ||
                        settings.maps_url.includes("/maps/embed"))
                        ? settings.maps_url
                        : "https://maps.google.com/maps?q=37.0788943,37.3246573&z=17&iwloc=near&output=embed"
                    }
                    title={`${settings.business_name} Konumu`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0 min-h-[320px]"
                    allowFullScreen
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 text-center">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/iletisim">
                <Button size="lg">
                  <Phone className="h-4 w-4" />
                  Bize Ulaşın
                </Button>
              </Link>
              <Link href="/hizmetler">
                <Button variant="outline" size="lg">
                  Hizmetleri İncele
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-6 pt-1 text-sm text-ink-secondary">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" />
                <span>Steril Ekipman</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-accent" />
                <span>Özenli & Dakik Hizmet</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <span>Kişiye Özel Kesim</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Infinite Gallery Filmstrip */}
      <GalleryFilmstrip images={gallery} />

      {/* Hours, Location & CTA */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2">
            <Card>
              <CardContent className="p-7 space-y-5">
                <div className="flex items-center gap-2 text-accent">
                  <Clock className="h-5 w-5" />
                  <h2 className="font-display text-2xl font-bold text-ink">
                    Çalışma Saatleri
                  </h2>
                </div>
                <ul className="divide-y divide-border-subtle text-sm">
                  {DAY_ORDER.map((dayKey) => {
                    const day = settings.working_hours[dayKey];
                    return (
                      <li
                        key={dayKey}
                        className="flex items-center justify-between py-2.5"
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

            <Card className="flex flex-col justify-between">
              <CardContent className="p-7 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-accent">
                    <MapPin className="h-5 w-5" />
                    <h2 className="font-display text-2xl font-bold text-ink">
                      Konum & İletişim
                    </h2>
                  </div>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {settings.address}
                  </p>
                </div>

                <div className="space-y-3 text-sm">
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                    className="flex items-center gap-2.5 text-ink hover:text-accent transition-colors"
                  >
                    <Phone className="h-4 w-4 text-accent" />
                    <span>{settings.phone}</span>
                  </a>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link href="/iletisim">
                    <Button size="lg">
                      <Phone className="h-4 w-4" />
                      İletişime Geç
                    </Button>
                  </Link>
                  {settings.maps_url && (
                    <a
                      href={settings.maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="lg">
                        Haritada Aç
                      </Button>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
