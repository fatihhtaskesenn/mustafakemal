import React from "react";
import { getBusinessSettings } from "@/lib/data/public";
import { PublicHeader } from "@/components/layout/header";
import { PublicFooter } from "@/components/layout/footer";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { settings } = await getBusinessSettings();

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-0">
      <PublicHeader
        businessName={settings.business_name}
        logoPath={settings.logo_path}
        instagramUrl={settings.instagram}
        tiktokUrl={settings.tiktok}
        whatsapp={settings.whatsapp}
      />
      <main className="flex-1">{children}</main>
      <PublicFooter settings={settings} />
      <MobileBottomNav />
    </div>
  );
}
