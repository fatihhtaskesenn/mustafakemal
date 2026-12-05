import { Play } from "lucide-react";
import type { InstagramReelItem } from "@/lib/data/instagram";

export function InstagramReelsSection({
  reels,
  instagramUrl,
}: {
  reels: InstagramReelItem[];
  instagramUrl: string;
}) {
  const profileUrl =
    instagramUrl || "https://www.instagram.com/mustafakemal_hairstudio/reels/";

  if (reels.length === 0) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((slot) => (
          <a
            key={slot}
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex aspect-[9/16] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface p-4 text-center transition-colors hover:border-accent"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent transition-transform group-hover:scale-110">
              <Play className="h-5 w-5 fill-current" />
            </span>
          </a>
        ))}
      </div>
    );
  }

  const gridClass =
    reels.length === 1
      ? "mx-auto max-w-xs"
      : reels.length === 2
        ? "mx-auto grid max-w-2xl grid-cols-2 gap-3"
        : reels.length === 3
          ? "mx-auto grid max-w-4xl grid-cols-2 gap-3 lg:grid-cols-3"
          : "grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4";

  return (
    <div className={gridClass}>
      {reels.map((reel) =>
        reel.kind === "embed" ? (
          <div
            key={reel.id}
            className="aspect-[9/16] overflow-hidden rounded-2xl bg-black shadow-[0_24px_48px_rgba(0,0,0,0.5)]"
          >
            <iframe
              src={reel.media_url}
              title="Instagram Reel"
              loading="lazy"
              className="h-full w-full border-0"
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        ) : (
          <div
            key={reel.id}
            className="aspect-[9/16] overflow-hidden rounded-2xl bg-black shadow-[0_24px_48px_rgba(0,0,0,0.5)]"
          >
            <video
              src={reel.media_url}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              className="h-full w-full object-cover"
            />
          </div>
        )
      )}
    </div>
  );
}
