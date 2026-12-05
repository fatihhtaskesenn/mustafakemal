import { requireManager } from "@/lib/auth/admin";
import { getBusinessSettings } from "@/lib/data/public";
import { getDevReelUrls } from "@/lib/data/dev-store";
import { SiteContentManager } from "@/components/admin/site-content-manager";

export default async function AdminSiteContentPage() {
  await requireManager();
  const { settings } = await getBusinessSettings();
  const initialReelUrls =
    settings.reel_urls && settings.reel_urls.some((u) => u.trim().length > 0)
      ? settings.reel_urls
      : getDevReelUrls();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">
          Site İçerikleri
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Ana sayfa, reels videoları, hakkımızda ve marka görsellerini buradan güncelleyin.
        </p>
      </div>
      <SiteContentManager settings={settings} initialReelUrls={initialReelUrls} />
    </div>
  );
}
