import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getDevAppointments } from "@/lib/data/dev-store";
import { getBusinessSettings } from "@/lib/data/public";
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getTodayInTimezone, timeToMinutes } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export interface UpcomingReminderItem {
  id: string;
  customer_name: string;
  customer_phone: string;
  appointment_date: string;
  start_time: string;
  service_name: string;
  minutes_until: number;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }

  const { settings } = await getBusinessSettings();
  const { dateStr: todayStr, timeStr: nowTimeStr } = getTodayInTimezone(
    settings.timezone
  );
  const nowMinutes = timeToMinutes(nowTimeStr);

  if (!isSupabaseConfigured()) {
    const items = getDevAppointments().sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
    const latest = items[0] ?? null;
    const pendingCount = items.filter((a) => a.status === "pending").length;

    const upcomingReminders: UpcomingReminderItem[] = items
      .filter((a) => a.status === "confirmed" && a.appointment_date === todayStr)
      .map((a) => {
        const startShort = a.start_time.slice(0, 5);
        const minutesUntil = timeToMinutes(startShort) - nowMinutes;
        return {
          id: a.id,
          customer_name: a.customer_name,
          customer_phone: a.customer_phone,
          appointment_date: a.appointment_date,
          start_time: startShort,
          service_name: a.service?.name ?? "Randevu",
          minutes_until: minutesUntil,
        };
      })
      .filter((item) => item.minutes_until > 0 && item.minutes_until <= 60)
      .sort((a, b) => a.minutes_until - b.minutes_until);

    return NextResponse.json(
      {
        total: items.length,
        pendingCount,
        latest: latest
          ? {
              id: latest.id,
              customer_name: latest.customer_name,
              appointment_date: latest.appointment_date,
              start_time: latest.start_time.slice(0, 5),
              service_name: latest.service?.name ?? "Randevu",
              created_at: latest.created_at,
            }
          : null,
        upcomingReminders,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const supabase = await createAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { total: 0, pendingCount: 0, latest: null, upcomingReminders: [] },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const [
    { data: latestRows },
    { count: total },
    { count: pendingCount },
    { data: todayConfirmedRows },
  ] = await Promise.all([
    supabase
      .from("appointments")
      .select(
        "id, customer_name, appointment_date, start_time, created_at, service:services(name)"
      )
      .order("created_at", { ascending: false })
      .limit(1),
    supabase.from("appointments").select("*", { count: "exact", head: true }),
    supabase
      .from("appointments")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("appointments")
      .select(
        "id, customer_name, customer_phone, appointment_date, start_time, service:services(name)"
      )
      .eq("status", "confirmed")
      .eq("appointment_date", todayStr),
  ]);

  const row = latestRows?.[0] as
    | {
        id: string;
        customer_name: string;
        appointment_date: string;
        start_time: string;
        created_at: string;
        service?: { name?: string } | Array<{ name?: string }> | null;
      }
    | undefined;

  const serviceName = Array.isArray(row?.service)
    ? row?.service[0]?.name
    : row?.service?.name;

  const upcomingReminders: UpcomingReminderItem[] = (todayConfirmedRows ?? [])
    .map((item) => {
      const r = item as {
        id: string;
        customer_name: string;
        customer_phone: string;
        appointment_date: string;
        start_time: string;
        service?: { name?: string } | Array<{ name?: string }> | null;
      };
      const svcName = Array.isArray(r.service)
        ? r.service[0]?.name
        : r.service?.name;
      const startShort = String(r.start_time).slice(0, 5);
      const minutesUntil = timeToMinutes(startShort) - nowMinutes;
      return {
        id: r.id,
        customer_name: r.customer_name,
        customer_phone: r.customer_phone,
        appointment_date: r.appointment_date,
        start_time: startShort,
        service_name: svcName ?? "Randevu",
        minutes_until: minutesUntil,
      };
    })
    .filter((item) => item.minutes_until > 0 && item.minutes_until <= 60)
    .sort((a, b) => a.minutes_until - b.minutes_until);

  return NextResponse.json(
    {
      total: total ?? 0,
      pendingCount: pendingCount ?? 0,
      latest: row
        ? {
            id: row.id,
            customer_name: row.customer_name,
            appointment_date: row.appointment_date,
            start_time: String(row.start_time).slice(0, 5),
            service_name: serviceName ?? "Randevu",
            created_at: row.created_at,
          }
        : null,
      upcomingReminders,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
