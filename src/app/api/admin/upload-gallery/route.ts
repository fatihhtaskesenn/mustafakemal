import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "avif"]);

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session || (!session.canSwitchMode && session.panelRole !== "manager")) {
    return NextResponse.json(
      { error: "Bu işlem için yönetici yetkisi gereklidir." },
      { status: session ? 403 : 401 }
    );
  }

  const formData = await req.formData();
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Lütfen bir görsel dosyası seçin." },
      { status: 400 }
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Görsel boyutu en fazla 10 MB olabilir." },
      { status: 400 }
    );
  }

  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const isSvg =
    ext === "svg" || file.type.toLowerCase().includes("svg");
  if (isSvg || !ALLOWED_EXTENSIONS.has(ext) || !file.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "Sadece JPG, PNG, WebP veya AVIF görseller yüklenebilir." },
      { status: 400 }
    );
  }

  const safeExt = ext;
  const fileName = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseConfigured()) {
    const supabase = await createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Veritabanı bağlantısı kurulamadı." },
        { status: 500 }
      );
    }

    const storagePath = `gallery/${fileName}`;
    const { error } = await supabase.storage
      .from("berber-media")
      .upload(storagePath, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: `Yükleme hatası: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ storage_path: storagePath });
  }

  const galleryDir = path.join(process.cwd(), "public", "media", "gallery");
  if (!fs.existsSync(galleryDir)) {
    fs.mkdirSync(galleryDir, { recursive: true });
  }
  fs.writeFileSync(path.join(galleryDir, fileName), buffer);

  return NextResponse.json({ storage_path: `/media/gallery/${fileName}` });
}
