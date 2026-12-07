import { requireManager } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { getDevGalleryImages } from "@/lib/data/dev-store";
import { GalleryManager } from "@/components/admin/gallery-manager";
import type { GalleryImage } from "@/types/database";

export default async function AdminGalleryPage() {
  await requireManager();
  const supabase = await createAdminClient();
  let images: GalleryImage[];
  if (supabase) {
    const { data } = await supabase
      .from("gallery_images")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    images = (data ?? []) as GalleryImage[];
  } else {
    images = getDevGalleryImages();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">
          Galeri Yönetimi
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Çalışma fotoğraflarınızı cihazınızdan yükleyin, sıralayın veya
          görünürlüğünü değiştirin.
        </p>
      </div>
      <GalleryManager initialImages={images} />
    </div>
  );
}
