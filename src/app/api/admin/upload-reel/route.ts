import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { getStoragePublicUrl, isSupabaseConfigured } from "@/lib/supabase/config";

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const ALLOWED_EXTENSIONS = new Set(["mp4", "webm", "mov"]);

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
  const slotRaw = formData.get("slot");
  const slot = typeof slotRaw === "string" ? Number(slotRaw) : 0;

  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return NextResponse.json(
      { error: "Geçersiz video sırası." },
      { status: 400 }
    );
  }

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Lütfen bir video dosyası seçin." },
      { status: 400 }
    );
  }

  if (file.size > MAX_VIDEO_BYTES) {
    return NextResponse.json(
      { error: "Video boyutu en fazla 50 MB olabilir." },
      { status: 400 }
    );
  }

  const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) && !file.type.startsWith("video/")) {
    return NextResponse.json(
      { error: "Sadece MP4, WEBM veya MOV video dosyaları yüklenebilir." },
      { status: 400 }
    );
  }

  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : "mp4";
  const fileName = `custom-reel-${slot}-${Date.now()}.${safeExt}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseConfigured()) {
    const supabase = await createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Veritabanı bağlantısı kurulamadı." },
        { status: 500 }
      );
    }

    const storagePath = `reels/${fileName}`;
    const { error } = await supabase.storage
      .from("berber-media")
      .upload(storagePath, buffer, {
        contentType: file.type || "video/mp4",
        upsert: true,
      });

    if (error) {
      return NextResponse.json(
        { error: `Yükleme hatası: ${error.message}` },
        { status: 500 }
      );
    }

    const publicUrl = getStoragePublicUrl(storagePath);
    if (!publicUrl) {
      return NextResponse.json(
        { error: "Video URL'si oluşturulamadı." },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: publicUrl });
  }

  const reelsDir = path.join(process.cwd(), "public", "media", "reels");
  if (!fs.existsSync(reelsDir)) {
    fs.mkdirSync(reelsDir, { recursive: true });
  }
  fs.writeFileSync(path.join(reelsDir, fileName), buffer);

  return NextResponse.json({ url: `/media/reels/${fileName}` });
}
