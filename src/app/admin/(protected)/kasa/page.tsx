import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import {
  getDevAppointments,
  getDevBarbers,
  getDevKasaEntries,
} from "@/lib/data/dev-store";
import { getBusinessSettings } from "@/lib/data/public";
import { getTodayInTimezone } from "@/lib/utils/format";
import { KasaManager } from "@/components/admin/kasa-manager";
import {
  isDeletedBarberTitle,
  type Appointment,
  type Barber,
  type KasaEntry,
} from "@/types/database";

export default async function AdminKasaPage() {
  const session = await requireAdmin();
  const supabase = await createAdminClient();
  const { settings } = await getBusinessSettings();
  const { dateStr: todayStr } = getTodayInTimezone(settings.timezone);

  let appointments: Appointment[] = [];
  let barbers: Barber[] = [];
  let kasaEntries: KasaEntry[] = [];

  if (supabase) {
    let apptsQuery = supabase
      .from("appointments")
      .select("*, service:services(id, name, price, duration_minutes)");
    let kasaQuery = supabase.from("kasa_entries").select("*");

    if (session.panelRole === "kasa") {
      apptsQuery = apptsQuery.eq("appointment_date", todayStr);
      kasaQuery = kasaQuery.eq("entry_date", todayStr);
    }

    const [apptsRes, barbersRes, kasaRes] = await Promise.all([
      apptsQuery.order("appointment_date", { ascending: false }),
      supabase.from("barbers").select("*").order("name", { ascending: true }),
      kasaQuery.order("entry_date", { ascending: false }),
    ]);

    barbers = ((barbersRes.data ?? []) as Barber[]).map((b) => ({
      ...b,
      is_deleted: isDeletedBarberTitle(b.title),
    }));
    const barberMap = new Map(barbers.map((b) => [b.id, b]));

    appointments = ((apptsRes.data ?? []) as Appointment[]).map((a) => {
      const matchedBarber = a.barber_id ? barberMap.get(a.barber_id) : undefined;
      const mappedName = matchedBarber?.name ?? null;
      const noteMatch =
        !mappedName && a.admin_note
          ? a.admin_note.match(/^(.+?)\s+tarafından\s+(?:eklendi|tamamlandı)/i)
          : null;
      return {
        ...a,
        barber_name: mappedName ?? (noteMatch ? noteMatch[1].trim() : null),
        barber_deleted: matchedBarber?.is_deleted ?? false,
      };
    });
    kasaEntries = ((kasaRes.data ?? []) as KasaEntry[]).map((k) => {
      const matchedBarber = k.barber_id ? barberMap.get(k.barber_id) : undefined;
      return {
        ...k,
        barber_name: matchedBarber?.name ?? null,
        barber_deleted: matchedBarber?.is_deleted ?? false,
      };
    });
  } else {
    appointments = getDevAppointments();
    barbers = getDevBarbers();
    kasaEntries = getDevKasaEntries();
  }

  return (
    <KasaManager
      appointments={appointments}
      kasaEntries={kasaEntries}
      barbers={barbers}
      todayStr={todayStr}
      panelRole={session.panelRole}
      currentBarberId={session.barberId}
      currentBarberName={session.displayName}
    />
  );
}
