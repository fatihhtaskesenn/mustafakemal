import type { Metadata } from "next";
import Link from "next/link";
import { Calendar } from "lucide-react";
import { getVisibleGalleryImages } from "@/lib/data/public";
import { GalleryGrid } from "@/components/public/gallery-grid";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Galeri",
  description: "Saç kesimi, sakal tasarımı ve stüdyomuzdan seçkin kareler.",
};

export default async function GalleryPage() {
  const images = await getVisibleGalleryImages();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 space-y-14">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Vitrin
        </p>
        <h1 className="font-display text-4xl font-bold text-ink sm:text-5xl">
          Galeri
        </h1>
      </div>

      <GalleryGrid images={images} />

      <Card className="bg-muted/60">
        <CardContent className="p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-ink">
              Tarzınızı Birlikte Şekillendirelim
            </h2>
            <p className="text-sm text-ink-secondary">
              Stil danışmanlığı ve bilgi almak için bizimle iletişime
              geçebilirsiniz.
            </p>
          </div>
          <Link href="/iletisim">
            <Button size="lg">
              Bize Ulaşın
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
