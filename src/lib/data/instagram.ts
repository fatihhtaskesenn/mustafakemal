import fs from "fs";
import path from "path";
import { getDevReelUrls } from "./dev-store";

export interface InstagramReelItem {
  id: string;
  kind: "video" | "embed";
  media_url: string;
  permalink: string;
  caption?: string;
}

interface GraphMediaResponse {
  data?: Array<{
    id: string;
    media_type: string;
    media_url?: string;
    permalink?: string;
    caption?: string;
  }>;
}

function extractReelShortcode(url: string): string | null {
  const match = url.match(/instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
}

export async function getLatestInstagramReels(
  limit = 4,
  customUrls?: string[]
): Promise<InstagramReelItem[]> {
  const configuredUrls =
    customUrls && customUrls.some((u) => u.trim().length > 0)
      ? customUrls
      : getDevReelUrls();

  const buildDefaultReels = async (): Promise<InstagramReelItem[]> => {
    const token = process.env.INSTAGRAM_ACCESS_TOKEN;

    // 1. Official Instagram Graph API (automatic latest 4 reels)
    if (token) {
      try {
        const url = `https://graph.instagram.com/me/media?fields=id,media_type,media_url,permalink,caption&limit=12&access_token=${encodeURIComponent(
          token
        )}`;
        const res = await fetch(url, { next: { revalidate: 1800 } });
        if (res.ok) {
          const json = (await res.json()) as GraphMediaResponse;
          const videos = (json.data ?? [])
            .filter((item) => item.media_type === "VIDEO" && item.media_url)
            .slice(0, limit)
            .map((item) => ({
              id: item.id,
              kind: "video" as const,
              media_url: item.media_url!,
              permalink: item.permalink ?? "#",
              caption: item.caption,
            }));

          if (videos.length > 0) return videos;
        }
      } catch {
        // Fallback below
      }
    }

    // 2. Local .mp4 files in public/media/reels/reel-1.mp4 .. reel-4.mp4
    const reelsDir = path.join(process.cwd(), "public", "media", "reels");
    const localReels: InstagramReelItem[] = [];
    for (let i = 1; i <= limit; i++) {
      const fileName = `reel-${i}.mp4`;
      if (fs.existsSync(path.join(reelsDir, fileName))) {
        localReels.push({
          id: `local-reel-${i}`,
          kind: "video",
          media_url: `/media/reels/${fileName}`,
          permalink: "https://www.instagram.com/mustafakemal_hairstudio/reels/",
        });
      }
    }
    if (localReels.length > 0) return localReels;

    // 3. Configured Instagram Reel URLs in env (comma-separated) or default @mustafakemal_hairstudio reel
    const defaultUrls = "https://www.instagram.com/reel/DfmqzM0Iyid/";

    const rawUrls = process.env.NEXT_PUBLIC_INSTAGRAM_REEL_URLS || defaultUrls;
    return rawUrls
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean)
      .slice(0, limit)
      .map((url, idx) => {
        const code = extractReelShortcode(url);
        if (!code) return null;
        return {
          id: `embed-${code}-${idx}`,
          kind: "embed" as const,
          media_url: `https://www.instagram.com/reel/${code}/embed/`,
          permalink: url,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const defaults = await buildDefaultReels();

  if (!configuredUrls.some((u) => u.trim().length > 0)) {
    return defaults;
  }

  const merged: InstagramReelItem[] = [];
  for (let i = 0; i < limit; i++) {
    const customUrl = (configuredUrls[i] ?? "").trim();
    const isInstagramPageUrl = /instagram\.com\/(?:reel|reels|p)\//i.test(
      customUrl
    );
    if (customUrl && !isInstagramPageUrl) {
      merged.push({
        id: `custom-video-${i + 1}`,
        kind: "video",
        media_url: customUrl,
        permalink: "#",
      });
    } else if (defaults[i]) {
      merged.push(defaults[i]);
    }
  }

  return merged;
}
