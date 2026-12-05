"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export function IntroHeroVideo() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {
      // Autoplay fallback if browser policy blocks playback
    });
  }, []);

  const handleEnded = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.currentTime = Math.max(0, video.duration - 0.05);
    }
  };

  const handleIntroClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current <= 400) {
      lastTapRef.current = 0;
      router.push("/admin");
      return;
    }
    lastTapRef.current = now;
  };

  return (
    <section
      aria-label="Mustafa Kemal Hair Studio Tanıtım"
      className="relative w-full overflow-hidden bg-transparent pt-2 pb-2"
    >
      <div
        className="relative mx-auto max-w-4xl px-4"
        onClick={handleIntroClick}
      >
        {/* closest-side guarantees 0% alpha before reaching any of the 4 edges */}
        <div
          className="relative mx-auto overflow-hidden"
          style={{
            WebkitMaskImage:
              "radial-gradient(closest-side at 50% 50%, #000 48%, rgba(0,0,0,0.65) 72%, transparent 98%)",
            maskImage:
              "radial-gradient(closest-side at 50% 50%, #000 48%, rgba(0,0,0,0.65) 72%, transparent 98%)",
          }}
        >
          <video
            ref={videoRef}
            src="/media/mustafakemalintro.mp4"
            autoPlay
            muted
            playsInline
            preload="auto"
            onEnded={handleEnded}
            className="mx-auto block w-full max-h-[56vh] object-contain select-none"
          />
        </div>
      </div>
    </section>
  );
}
