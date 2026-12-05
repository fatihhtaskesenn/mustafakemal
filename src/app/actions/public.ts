"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  appointmentSchema,
  contactMessageSchema,
} from "@/lib/validations/schemas";
import {
  generateDaySlotTimeline,
  getDayKeyFromDateString,
  getTodayInTimezone,
  type SlotTimelineItem,
} from "@/lib/utils/format";
import { getBusinessSettings, getSpecialClosedDates } from "@/lib/data/public";
import { FALLBACK_SERVICES } from "@/lib/data/defaults";
import {
  createDevAppointment,
  getDevBookedSlots,
} from "@/lib/data/dev-store";
import type { BookedSlot, Service } from "@/types/database";

export interface ActionResult<T = null> {
  success: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string[]>;
}

export async function submitContactMessage(
  formData: unknown
): Promise<ActionResult> {
  const parsed = contactMessageSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      success: false,
      message: "Lütfen form alanlarını kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return {
      success: false,
      message:
        "Veritabanı bağlantısı henüz yapılandırılmamış. Lütfen .env.local ayarlarını tamamlayın.",
    };
  }

  const { error } = await supabase.from("contact_messages").insert({
    name: parsed.data.name,
    contact: parsed.data.contact,
    message: parsed.data.message,
    is_read: false,
    is_archived: false,
  });

  if (error) {
    return {
      success: false,
      message: "Mesajınız gönderilirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }

  revalidatePath("/admin/mesajlar");
  return {
    success: true,
    message: "Mesajınız başarıyla iletildi. En kısa sürede dönüş yapacağız.",
  };
}

export async function getAvailableSlotsAction(params: {
  serviceId: string;
  dateStr: string;
}): Promise<{
  slots: string[];
  timeline: SlotTimelineItem[];
  closedReason: string | null;
}> {
  const { serviceId, dateStr } = params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return { slots: [], timeline: [], closedReason: "Geçersiz tarih formatı." };
  }

  const [{ settings }, closedDates] = await Promise.all([
    getBusinessSettings(),
    getSpecialClosedDates(),
  ]);

  const { dateStr: todayStr, timeStr: currentTimeStr } = getTodayInTimezone(
    settings.timezone
  );

  if (dateStr < todayStr) {
    return { slots: [], timeline: [], closedReason: "Geçmiş bir tarih seçilemez." };
  }

  if (!settings.allow_same_day && dateStr === todayStr) {
    return { slots: [], timeline: [], closedReason: "Aynı gün için randevu alımı kapalıdır." };
  }

  const closedEntry = closedDates.find((d) => d.closed_date === dateStr);
  if (closedEntry) {
    return {
      slots: [],
      timeline: [],
      closedReason: closedEntry.reason
        ? `İşletme kapalı (${closedEntry.reason}).`
        : "İşletme bu tarihte kapalıdır.",
    };
  }

  const dayKey = getDayKeyFromDateString(dateStr);
  const daySchedule = settings.working_hours[dayKey];
  if (!daySchedule || !daySchedule.is_open) {
    return { slots: [], timeline: [], closedReason: "İşletme seçilen günde kapalıdır." };
  }

  const supabase = await createClient();
  let durationMinutes = 30;
  let bookedSlots: BookedSlot[] = [];

  if (supabase) {
    const [{ data: svc }, { data: booked }] = await Promise.all([
      supabase
        .from("services")
        .select("duration_minutes, is_active")
        .eq("id", serviceId)
        .maybeSingle(),
      supabase.rpc("get_booked_slots", { p_date: dateStr }),
    ]);

    if (!svc || !svc.is_active) {
      return { slots: [], timeline: [], closedReason: "Seçilen hizmet aktif değil." };
    }
    durationMinutes = (svc as Pick<Service, "duration_minutes">).duration_minutes;
    bookedSlots = (booked as BookedSlot[] | null) ?? [];
  } else {
    const devSvc = FALLBACK_SERVICES.find((s) => s.id === serviceId);
    if (devSvc) {
      durationMinutes = devSvc.duration_minutes;
    }
    bookedSlots = getDevBookedSlots(dateStr);
  }

  const timeline = generateDaySlotTimeline({
    openTime: daySchedule.open,
    closeTime: daySchedule.close,
    intervalMinutes: settings.slot_interval_minutes,
    durationMinutes,
    bufferMinutes: settings.buffer_minutes,
    bookedSlots,
    isToday: dateStr === todayStr,
    currentTimeStr,
  });

  const slots = timeline
    .filter((item) => item.status === "available")
    .map((item) => item.time);

  return {
    slots,
    timeline,
    closedReason: slots.length === 0 ? "Bu tarihte uygun saat kalmadı." : null,
  };
}

export async function createAppointmentAction(
  payload: unknown
): Promise<
  ActionResult<{
    id: string;
    appointment_date: string;
    start_time: string;
    end_time: string;
    status: string;
  }>
> {
  void payload;
  return {
    success: false,
    message:
      "Online randevu kapalıdır. Randevu için lütfen bizimle iletişime geçin.",
  };
}

export async function createAppointmentActionLegacyUnused(
  payload: unknown
): Promise<
  ActionResult<{
    id: string;
    appointment_date: string;
    start_time: string;
    end_time: string;
    status: string;
  }>
> {
  const parsed = appointmentSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: "Lütfen randevu bilgilerinizi kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    const { settings } = await getBusinessSettings();
    const { data: devCreated, error: devError } = createDevAppointment({
      service_id: parsed.data.service_id,
      customer_name: parsed.data.customer_name,
      customer_phone: parsed.data.customer_phone,
      appointment_date: parsed.data.appointment_date,
      start_time: parsed.data.start_time,
      customer_note: parsed.data.customer_note ?? "",
      buffer_minutes: settings.buffer_minutes,
    });

    if (devError || !devCreated) {
      return {
        success: false,
        message: devError ?? "Randevu oluşturulamadı.",
      };
    }

    revalidatePath("/randevu");
    revalidatePath("/admin");
    revalidatePath("/admin/randevular");

    return {
      success: true,
      message: "Randevunuz oluşturulmuştur.",
      data: {
        id: devCreated.id,
        appointment_date: devCreated.appointment_date,
        start_time: devCreated.start_time,
        end_time: devCreated.end_time,
        status: devCreated.status,
      },
    };
  }

  const { data, error } = await supabase.rpc("create_appointment_secure", {
    p_service_id: parsed.data.service_id,
    p_customer_name: parsed.data.customer_name,
    p_customer_phone: parsed.data.customer_phone,
    p_appointment_date: parsed.data.appointment_date,
    p_start_time: parsed.data.start_time,
    p_customer_note: parsed.data.customer_note ?? "",
  });

  if (error) {
    const cleanMsg =
      error.message && !error.message.includes("PGRST")
        ? error.message
        : "Randevu oluşturulurken bir sorun oluştu. Lütfen başka bir saat seçip tekrar deneyin.";
    return {
      success: false,
      message: cleanMsg,
    };
  }

  revalidatePath("/randevu");
  revalidatePath("/admin");
  revalidatePath("/admin/randevular");

  return {
    success: true,
    message: "Randevunuz başarıyla oluşturuldu.",
    data: {
      id: data.id,
      appointment_date: data.appointment_date,
      start_time: data.start_time,
      end_time: data.end_time,
      status: data.status,
    },
  };
}
