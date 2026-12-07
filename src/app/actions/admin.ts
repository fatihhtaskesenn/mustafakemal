"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  assertAdminOrThrow,
  assertKasaOrManagerOrThrow,
  assertManagerOrThrow,
  DEV_ADMIN_COOKIE,
} from "@/lib/auth/admin";
import {
  addDevGalleryImage,
  createDevAppointment,
  createDevKasaEntry,
  deleteDevBarber,
  deleteDevGalleryImage,
  deleteDevKasaEntry,
  getDevActiveBarbers,
  getDevBarberById,
  saveDevReelUrls,
  updateDevAppointmentStatus,
  updateDevGalleryImage,
  upsertDevBarber,
} from "@/lib/data/dev-store";
import {
  appointmentSchema,
  barberSchema,
  galleryImageSchema,
  kasaEntrySchema,
  loginSchema,
  serviceSchema,
  specialClosedDateSchema,
} from "@/lib/validations/schemas";
import { minutesToTime, timeToMinutes } from "@/lib/utils/format";
import type {
  AppointmentStatus,
  KasaEntryType,
  PaymentMethod,
  WorkingHours,
} from "@/types/database";

export interface AdminActionResult {
  success: boolean;
  message: string;
}

export async function loginAdminAction(payload: {
  login_type?: "manager" | "barber" | "kasa";
  barber_id?: string;
  password?: string;
}): Promise<AdminActionResult> {
  const parsed = loginSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Geçersiz giriş isteği.",
    };
  }

  const cookieStore = await cookies();

  if (parsed.data.login_type === "barber") {
    if (!parsed.data.barber_id) {
      return { success: false, message: "Lütfen berber seçin." };
    }

    const supabase = await createClient();
    let barberName = "";
    let barberActive = false;

    if (!supabase) {
      const devBarber = getDevBarberById(parsed.data.barber_id);
      if (!devBarber) {
        return { success: false, message: "Berber bulunamadı." };
      }
      barberName = devBarber.name;
      barberActive = devBarber.is_active;
    } else {
      const { data: dbBarber } = await supabase
        .from("barbers")
        .select("id, name, is_active")
        .eq("id", parsed.data.barber_id)
        .maybeSingle();

      if (!dbBarber) {
        return { success: false, message: "Berber bulunamadı." };
      }
      barberName = dbBarber.name;
      barberActive = dbBarber.is_active;
    }

    if (!barberActive) {
      return { success: false, message: "Bu berber hesabı pasif durumda." };
    }

    cookieStore.set(
      DEV_ADMIN_COOKIE,
      JSON.stringify({
        panelRole: "barber",
        barberId: parsed.data.barber_id,
        displayName: barberName,
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      }
    );
    revalidatePath("/admin");
    return { success: true, message: "Giriş başarılı." };
  }

  if (parsed.data.login_type === "kasa") {
    cookieStore.set(
      DEV_ADMIN_COOKIE,
      JSON.stringify({
        panelRole: "kasa",
        barberId: null,
        displayName: "Kasa Paneli",
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      }
    );
    revalidatePath("/admin");
    return { success: true, message: "Kasa girişi başarılı." };
  }

  // Temporary passwordless manager login for preview/testing
  cookieStore.set(
    DEV_ADMIN_COOKIE,
    JSON.stringify({
      panelRole: "manager",
      barberId: null,
      displayName: "Mustafa Kemal",
      canSwitchMode: true,
      managerMode: "management",
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    }
  );
  revalidatePath("/admin");
  return { success: true, message: "Giriş başarılı." };
}

export async function switchManagerModeAction(
  mode: "management" | "barber"
): Promise<AdminActionResult> {
  await assertManagerOrThrow();
  const cookieStore = await cookies();
  cookieStore.set(
    DEV_ADMIN_COOKIE,
    JSON.stringify({
      panelRole: "manager",
      barberId: null,
      displayName: "Mustafa Kemal",
      canSwitchMode: true,
      managerMode: mode,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    }
  );
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/randevular");
  revalidatePath("/admin/kasa");
  return {
    success: true,
    message:
      mode === "barber" ? "Berber moduna geçildi." : "Yönetim moduna geçildi.",
  };
}

export async function logoutAdminAction() {
  const cookieStore = await cookies();
  cookieStore.delete(DEV_ADMIN_COOKIE);
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}

export async function getLoginBarbersAction(): Promise<
  Array<{ id: string; name: string; title: string; pin?: string }>
> {
  const supabase = await createClient();
  if (!supabase) {
    return getDevActiveBarbers().map((b) => ({
      id: b.id,
      name: b.name,
      title: b.title,
      pin: b.pin,
    }));
  }
  const { data } = await supabase
    .from("barbers")
    .select("id, name, title")
    .eq("is_active", true)
    .order("name", { ascending: true });
  return data ?? [];
}

export async function updateAppointmentStatusAction(params: {
  id: string;
  status: AppointmentStatus;
  admin_note?: string;
  barber_id?: string | null;
  barber_name?: string | null;
  payment_method?: PaymentMethod | null;
  final_price?: number | null;
}): Promise<AdminActionResult> {
  const session = await assertAdminOrThrow();
  const resolvedBarberId =
    params.barber_id !== undefined
      ? params.barber_id
      : session.panelRole === "barber"
        ? session.barberId
        : undefined;
  const resolvedBarberName =
    params.barber_name !== undefined
      ? params.barber_name
      : session.panelRole === "barber"
        ? session.displayName
        : undefined;

  const supabase = await createClient();
  if (!supabase) {
    const ok = updateDevAppointmentStatus({
      ...params,
      ...(resolvedBarberId !== undefined ? { barber_id: resolvedBarberId } : {}),
      ...(resolvedBarberName !== undefined
        ? { barber_name: resolvedBarberName }
        : {}),
    });
    if (!ok) {
      return { success: false, message: "Randevu bulunamadı." };
    }
    revalidatePath("/admin");
    revalidatePath("/admin/randevular");
    revalidatePath("/admin/kasa");
    revalidatePath("/randevu");
    return { success: true, message: "Randevu durumu güncellendi." };
  }

  const updatePayload: {
    status: AppointmentStatus;
    admin_note?: string;
    barber_id?: string | null;
    payment_method?: PaymentMethod | null;
    final_price?: number | null;
  } = {
    status: params.status,
  };
  if (typeof params.admin_note === "string") {
    updatePayload.admin_note = params.admin_note.trim();
  }
  if (resolvedBarberId !== undefined) {
    updatePayload.barber_id = resolvedBarberId;
  }
  if (params.payment_method !== undefined) {
    updatePayload.payment_method = params.payment_method;
  }
  if (params.final_price !== undefined) {
    updatePayload.final_price = params.final_price;
  }

  const { error } = await supabase
    .from("appointments")
    .update(updatePayload)
    .eq("id", params.id);

  if (error) {
    return {
      success: false,
      message: "Randevu güncellenirken bir hata oluştu.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/randevular");
  revalidatePath("/admin/kasa");
  revalidatePath("/randevu");
  return { success: true, message: "Randevu durumu güncellendi." };
}

export async function createAdminAppointmentAction(payload: {
  service_id: string;
  barber_id?: string | null;
  barber_name?: string | null;
  final_price?: number | null;
  appointment_date: string;
  start_time: string;
  customer_name: string;
  customer_phone: string;
  customer_note?: string;
}): Promise<AdminActionResult> {
  const session = await assertAdminOrThrow();
  const parsed = appointmentSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Lütfen tüm alanları kontrol edin.",
    };
  }

  const assignedBarberId =
    session.panelRole === "barber"
      ? session.barberId
      : payload.barber_id || null;
  const assignedBarberName =
    session.panelRole === "barber"
      ? session.displayName
      : payload.barber_name || null;

  const supabase = await createClient();
  if (!supabase) {
    const { data, error } = createDevAppointment({
      service_id: parsed.data.service_id,
      barber_id: assignedBarberId,
      barber_name: assignedBarberName,
      final_price: payload.final_price ?? null,
      customer_name: parsed.data.customer_name,
      customer_phone: parsed.data.customer_phone,
      appointment_date: parsed.data.appointment_date,
      start_time: parsed.data.start_time,
      customer_note: parsed.data.customer_note ?? "",
      status: "confirmed",
    });
    if (error || !data) {
      return { success: false, message: error ?? "Randevu eklenemedi." };
    }
    revalidatePath("/admin");
    revalidatePath("/admin/randevular");
    revalidatePath("/admin/kasa");
    revalidatePath("/randevu");
    return { success: true, message: "Randevu onaylı olarak eklendi." };
  }

  const { data: svc } = await supabase
    .from("services")
    .select("duration_minutes, price")
    .eq("id", parsed.data.service_id)
    .maybeSingle();

  if (!svc) {
    return { success: false, message: "Seçilen hizmet bulunamadı." };
  }

  const endTime = minutesToTime(
    timeToMinutes(parsed.data.start_time) + svc.duration_minutes
  );

  const { error } = await supabase.from("appointments").insert({
    service_id: parsed.data.service_id,
    barber_id: assignedBarberId,
    final_price: payload.final_price ?? null,
    customer_name: parsed.data.customer_name,
    customer_phone: parsed.data.customer_phone,
    appointment_date: parsed.data.appointment_date,
    start_time: parsed.data.start_time,
    end_time: endTime,
    status: "confirmed",
    customer_note: parsed.data.customer_note ?? "",
    admin_note: `${session.displayName} tarafından eklendi`,
  });

  if (error) {
    return {
      success: false,
      message: "Seçilen saatte çakışan bir randevu olabilir.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/randevular");
  revalidatePath("/admin/kasa");
  revalidatePath("/randevu");
  return { success: true, message: "Randevu onaylı olarak eklendi." };
}

export async function upsertServiceAction(params: {
  id?: string;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
  sort_order: number;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const parsed = serviceSchema.safeParse(params);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Hizmet bilgileri geçersiz.",
    };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  if (params.id) {
    const { error } = await supabase
      .from("services")
      .update(parsed.data)
      .eq("id", params.id);
    if (error) {
      return { success: false, message: "Hizmet güncellenemedi." };
    }
  } else {
    const { error } = await supabase.from("services").insert(parsed.data);
    if (error) {
      return { success: false, message: "Hizmet eklenemedi." };
    }
  }

  revalidatePath("/");
  revalidatePath("/hizmetler");
  revalidatePath("/randevu");
  revalidatePath("/admin/hizmetler");
  return {
    success: true,
    message: params.id ? "Hizmet güncellendi." : "Hizmet eklendi.",
  };
}

export async function deleteServiceAction(id: string): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) {
    return {
      success: false,
      message:
        "Bu hizmete bağlı randevular olduğu için silinemiyor. Bunun yerine pasife alabilirsiniz.",
    };
  }

  revalidatePath("/");
  revalidatePath("/hizmetler");
  revalidatePath("/randevu");
  revalidatePath("/admin/hizmetler");
  return { success: true, message: "Hizmet silindi." };
}

export async function addGalleryImageAction(params: {
  storage_path: string;
  alt_text: string;
  caption: string;
  category: "sac" | "sakal" | "oncesi_sonrasi" | "mekan" | "detay";
  sort_order: number;
  is_visible: boolean;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const parsed = galleryImageSchema.safeParse(params);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Görsel bilgileri geçersiz.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    addDevGalleryImage({
      storage_path: params.storage_path,
      ...parsed.data,
    });
    revalidatePath("/");
    revalidatePath("/galeri");
    revalidatePath("/admin/galeri");
    return { success: true, message: "Galeri görseli eklendi." };
  }

  const { error } = await supabase.from("gallery_images").insert({
    storage_path: params.storage_path,
    ...parsed.data,
  });

  if (error) {
    return { success: false, message: "Görsel veritabanına kaydedilemedi." };
  }

  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/admin/galeri");
  return { success: true, message: "Galeri görseli eklendi." };
}

export async function updateGalleryImageAction(params: {
  id: string;
  is_visible: boolean;
  sort_order: number;
  alt_text: string;
  caption: string;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) {
    const ok = updateDevGalleryImage(params);
    if (!ok) return { success: false, message: "Görsel bulunamadı." };
    revalidatePath("/");
    revalidatePath("/galeri");
    revalidatePath("/admin/galeri");
    return { success: true, message: "Görsel güncellendi." };
  }

  const { error } = await supabase
    .from("gallery_images")
    .update({
      is_visible: params.is_visible,
      sort_order: params.sort_order,
      alt_text: params.alt_text.trim(),
      caption: params.caption.trim(),
    })
    .eq("id", params.id);

  if (error) {
    return { success: false, message: "Görsel güncellenemedi." };
  }

  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/admin/galeri");
  return { success: true, message: "Görsel güncellendi." };
}

export async function deleteGalleryImageAction(params: {
  id: string;
  storage_path: string;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) {
    const ok = deleteDevGalleryImage(params.id);
    if (!ok) return { success: false, message: "Görsel bulunamadı." };
    revalidatePath("/");
    revalidatePath("/galeri");
    revalidatePath("/admin/galeri");
    return { success: true, message: "Görsel silindi." };
  }

  if (params.storage_path && !params.storage_path.startsWith("http")) {
    await supabase.storage.from("berber-media").remove([params.storage_path]);
  }

  const { error } = await supabase
    .from("gallery_images")
    .delete()
    .eq("id", params.id);

  if (error) {
    return { success: false, message: "Görsel silinemedi." };
  }

  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/admin/galeri");
  return { success: true, message: "Görsel silindi." };
}

export async function updateSiteContentAction(payload: {
  business_name: string;
  tagline: string;
  description: string;
  hero_title: string;
  hero_subtitle: string;
  about_title: string;
  about_content: string;
  footer_text: string;
  hero_image_path?: string | null;
  logo_path?: string | null;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase
    .from("business_settings")
    .update({
      business_name: payload.business_name.trim(),
      tagline: payload.tagline.trim(),
      description: payload.description.trim(),
      hero_title: payload.hero_title.trim(),
      hero_subtitle: payload.hero_subtitle.trim(),
      about_title: payload.about_title.trim(),
      about_content: payload.about_content.trim(),
      footer_text: payload.footer_text.trim(),
      ...(payload.hero_image_path !== undefined
        ? { hero_image_path: payload.hero_image_path }
        : {}),
      ...(payload.logo_path !== undefined
        ? { logo_path: payload.logo_path }
        : {}),
    })
    .eq("id", 1);

  if (error) {
    return { success: false, message: "Site içerikleri güncellenemedi." };
  }

  revalidatePath("/");
  revalidatePath("/hakkimizda");
  revalidatePath("/iletisim");
  revalidatePath("/admin/site-icerikleri");
  return { success: true, message: "Site içerikleri kaydedildi." };
}

export async function updateReelUrlsAction(
  urls: string[]
): Promise<AdminActionResult> {
  await assertAdminOrThrow();

  const normalized = Array.from({ length: 4 }, (_, i) =>
    typeof urls[i] === "string" ? urls[i].trim() : ""
  );

  for (let i = 0; i < normalized.length; i++) {
    const val = normalized[i];
    if (!val) continue;
    if (/instagram\.com\/(?:reel|reels|p)\//i.test(val)) {
      return {
        success: false,
        message: `${i + 1}. video için Instagram sayfa linki yerine "Video Yükle" butonunu kullanın veya doğrudan .mp4 video linki girin.`,
      };
    }
    if (
      !val.startsWith("https://") &&
      !val.startsWith("http://") &&
      !val.startsWith("/")
    ) {
      return {
        success: false,
        message: `${i + 1}. video linki geçerli bir URL (https://...) veya yerel yol (/media/...) olmalıdır.`,
      };
    }
  }

  const supabase = await createClient();
  if (!supabase) {
    saveDevReelUrls(normalized);
    revalidatePath("/");
    revalidatePath("/admin/site-icerikleri");
    return { success: true, message: "Reels video linkleri kaydedildi." };
  }

  const { error } = await supabase
    .from("business_settings")
    .update({ reel_urls: normalized })
    .eq("id", 1);

  if (error) {
    return {
      success: false,
      message: "Reels video linkleri güncellenemedi.",
    };
  }

  revalidatePath("/");
  revalidatePath("/admin/site-icerikleri");
  return { success: true, message: "Reels video linkleri kaydedildi." };
}

export async function updateBusinessSettingsAction(payload: {
  business_name: string;
  address: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  tiktok?: string;
  maps_url: string;
  working_hours: WorkingHours;
  slot_interval_minutes: number;
  buffer_minutes: number;
  allow_same_day: boolean;
  max_advance_days: number;
  auto_confirm_appointments: boolean;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase
    .from("business_settings")
    .update({
      business_name: payload.business_name.trim(),
      address: payload.address.trim(),
      phone: payload.phone.trim(),
      whatsapp: payload.whatsapp.trim(),
      instagram: payload.instagram.trim(),
      ...(typeof payload.tiktok === "string"
        ? { tiktok: payload.tiktok.trim() }
        : {}),
      maps_url: payload.maps_url.trim(),
      working_hours: payload.working_hours,
      slot_interval_minutes: Number(payload.slot_interval_minutes),
      buffer_minutes: Number(payload.buffer_minutes),
      allow_same_day: payload.allow_same_day,
      max_advance_days: Number(payload.max_advance_days),
      auto_confirm_appointments: payload.auto_confirm_appointments,
    })
    .eq("id", 1);

  if (error) {
    return { success: false, message: "Ayarlar kaydedilemedi." };
  }

  revalidatePath("/");
  revalidatePath("/iletisim");
  revalidatePath("/randevu");
  revalidatePath("/admin/ayarlar");
  return { success: true, message: "İşletme ve randevu ayarları güncellendi." };
}

export async function addSpecialClosedDateAction(payload: {
  closed_date: string;
  reason: string;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const parsed = specialClosedDateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Geçersiz tarih.",
    };
  }

  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase
    .from("special_closed_dates")
    .insert(parsed.data);

  if (error) {
    return {
      success: false,
      message: "Tarih eklenemedi (zaten kapalı olabilir).",
    };
  }

  revalidatePath("/randevu");
  revalidatePath("/admin/ayarlar");
  return { success: true, message: "Özel kapalı tarih eklendi." };
}

export async function deleteSpecialClosedDateAction(
  id: string
): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase
    .from("special_closed_dates")
    .delete()
    .eq("id", id);

  if (error) {
    return { success: false, message: "Tarih silinemedi." };
  }

  revalidatePath("/randevu");
  revalidatePath("/admin/ayarlar");
  return { success: true, message: "Kapalı tarih kaldırıldı." };
}

export async function toggleMessageReadAction(params: {
  id: string;
  is_read: boolean;
}): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase
    .from("contact_messages")
    .update({ is_read: params.is_read })
    .eq("id", params.id);

  if (error) {
    return { success: false, message: "Mesaj durumu güncellenemedi." };
  }

  revalidatePath("/admin/mesajlar");
  return { success: true, message: "Mesaj durumu güncellendi." };
}

export async function deleteContactMessageAction(
  id: string
): Promise<AdminActionResult> {
  await assertAdminOrThrow();
  const supabase = await createClient();
  if (!supabase) return { success: false, message: "Veritabanı bağlantısı yok." };

  const { error } = await supabase
    .from("contact_messages")
    .delete()
    .eq("id", id);

  if (error) {
    return { success: false, message: "Mesaj silinemedi." };
  }

  revalidatePath("/admin/mesajlar");
  return { success: true, message: "Mesaj silindi." };
}

// --- Berber Yönetimi (Yönetici Berber) ---

export async function upsertBarberAction(params: {
  id?: string;
  name: string;
  title?: string;
  pin: string;
  commission_rate: number;
  is_active: boolean;
}): Promise<AdminActionResult> {
  await assertManagerOrThrow();
  const parsed = barberSchema.safeParse(params);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Geçersiz berber bilgisi.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    upsertDevBarber({
      id: params.id,
      name: parsed.data.name,
      title: parsed.data.title ?? "Berber",
      pin: parsed.data.pin,
      commission_rate: parsed.data.commission_rate,
      is_active: parsed.data.is_active,
    });
    revalidatePath("/admin/berberler");
    revalidatePath("/admin/randevular");
    revalidatePath("/admin/kasa");
    revalidatePath("/admin/login");
    return {
      success: true,
      message: params.id ? "Berber güncellendi." : "Yeni berber eklendi.",
    };
  }

  const payload = {
    name: parsed.data.name,
    title: parsed.data.title ?? "Berber",
    pin: parsed.data.pin,
    commission_rate: parsed.data.commission_rate,
    is_active: parsed.data.is_active,
  };

  if (params.id) {
    const { error } = await supabase
      .from("barbers")
      .update(payload)
      .eq("id", params.id);
    if (error) {
      return { success: false, message: "Berber güncellenemedi." };
    }
  } else {
    const { error } = await supabase.from("barbers").insert(payload);
    if (error) {
      return { success: false, message: "Berber eklenemedi." };
    }
  }

  revalidatePath("/admin/berberler");
  revalidatePath("/admin/randevular");
  revalidatePath("/admin/kasa");
  revalidatePath("/admin/login");
  return {
    success: true,
    message: params.id ? "Berber güncellendi." : "Yeni berber eklendi.",
  };
}

export async function deleteBarberAction(id: string): Promise<AdminActionResult> {
  await assertManagerOrThrow();
  const supabase = await createClient();
  if (!supabase) {
    const ok = deleteDevBarber(id);
    if (!ok) {
      return { success: false, message: "Berber bulunamadı." };
    }
    revalidatePath("/admin/berberler");
    revalidatePath("/admin/randevular");
    revalidatePath("/admin/kasa");
    revalidatePath("/admin/login");
    return { success: true, message: "Berber silindi." };
  }

  const { error } = await supabase.from("barbers").delete().eq("id", id);
  if (error) {
    return { success: false, message: "Berber silinemedi." };
  }

  revalidatePath("/admin/berberler");
  revalidatePath("/admin/randevular");
  revalidatePath("/admin/kasa");
  revalidatePath("/admin/login");
  return { success: true, message: "Berber silindi." };
}

// --- Kasa Paneli İşlemleri (Yönetici Berber) ---

export async function createKasaEntryAction(params: {
  type: KasaEntryType;
  amount: number;
  payment_method: PaymentMethod;
  description: string;
  entry_date: string;
  barber_id?: string | null;
  barber_name?: string | null;
}): Promise<AdminActionResult> {
  const session = await assertKasaOrManagerOrThrow();
  const parsed = kasaEntrySchema.safeParse(params);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Geçersiz kasa kaydı.",
    };
  }

  if (parsed.data.type === "expense" && session.panelRole !== "manager") {
    return {
      success: false,
      message: "Gider kaydı yalnızca Yönetici Berber panelinden eklenebilir.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    let resolvedBarberName = params.barber_name ?? null;
    if (parsed.data.barber_id && !resolvedBarberName) {
      resolvedBarberName =
        getDevBarberById(parsed.data.barber_id)?.name ?? null;
    }

    createDevKasaEntry({
      type: parsed.data.type,
      amount: parsed.data.amount,
      payment_method: parsed.data.payment_method,
      description: parsed.data.description,
      entry_date: parsed.data.entry_date,
      barber_id: parsed.data.barber_id || null,
      barber_name: resolvedBarberName,
      created_by: session.displayName,
    });
    revalidatePath("/admin/kasa");
    return { success: true, message: "Kasa hareketi kaydedildi." };
  }

  const { error } = await supabase.from("kasa_entries").insert({
    type: parsed.data.type,
    amount: parsed.data.amount,
    payment_method: parsed.data.payment_method,
    description: parsed.data.description,
    entry_date: parsed.data.entry_date,
    barber_id: parsed.data.barber_id || null,
    created_by: session.displayName,
  });

  if (error) {
    return { success: false, message: "Kasa hareketi kaydedilemedi." };
  }

  revalidatePath("/admin/kasa");
  return { success: true, message: "Kasa hareketi kaydedildi." };
}

export async function deleteKasaEntryAction(
  id: string
): Promise<AdminActionResult> {
  await assertKasaOrManagerOrThrow();
  const supabase = await createClient();
  if (!supabase) {
    const ok = deleteDevKasaEntry(id);
    if (!ok) {
      return { success: false, message: "Kayıt bulunamadı." };
    }
    revalidatePath("/admin/kasa");
    return { success: true, message: "Kasa kaydı silindi." };
  }

  const { error } = await supabase.from("kasa_entries").delete().eq("id", id);
  if (error) {
    return { success: false, message: "Kasa kaydı silinemedi." };
  }

  revalidatePath("/admin/kasa");
  return { success: true, message: "Kasa kaydı silindi." };
}
