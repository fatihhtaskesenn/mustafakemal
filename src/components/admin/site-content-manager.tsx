"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import type { BusinessSettings } from "@/types/database";
import { updateSiteContentAction } from "@/app/actions/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function SiteContentManager({
  settings,
}: {
  settings: BusinessSettings;
  initialReelUrls?: string[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [businessName, setBusinessName] = useState(settings.business_name);
  const [tagline, setTagline] = useState(settings.tagline);
  const [description, setDescription] = useState(settings.description);
  const [heroTitle, setHeroTitle] = useState(settings.hero_title);
  const [heroSubtitle, setHeroSubtitle] = useState(settings.hero_subtitle);
  const [aboutTitle, setAboutTitle] = useState(settings.about_title);
  const [aboutContent, setAboutContent] = useState(settings.about_content);
  const [footerText, setFooterText] = useState(settings.footer_text);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateSiteContentAction({
      business_name: businessName,
      tagline,
      description,
      hero_title: heroTitle,
      hero_subtitle: heroSubtitle,
      about_title: aboutTitle,
      about_content: aboutContent,
      footer_text: footerText,
    });
    setSaving(false);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }
    toast({ title: "Kaydedildi", description: res.message, type: "success" });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardContent className="p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Marka & Ana Sayfa Yazıları
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-ink">
                  İşletme Adı
                </label>
                <Input
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-ink">
                  Slogan (Üst Rozet)
                </label>
                <Input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Ana Sayfa Başlığı (Hero Title)
              </label>
              <Input
                required
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Ana Sayfa Açıklaması (Hero Subtitle)
              </label>
              <Textarea
                rows={2}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Hakkımızda & Footer
            </h2>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Kısa Tanıtım
              </label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Hakkımızda Başlığı
              </label>
              <Input
                value={aboutTitle}
                onChange={(e) => setAboutTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Hakkımızda Metni
              </label>
              <Textarea
                rows={5}
                value={aboutContent}
                onChange={(e) => setAboutContent(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-ink">
                Footer Açıklaması
              </label>
              <Input
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" size="lg" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "Kaydediliyor..." : "Site İçeriklerini Kaydet"}
        </Button>
      </form>
    </div>
  );
}
