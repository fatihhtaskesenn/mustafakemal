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
import type { Appointment, Barber, KasaEntry } from "@/types/database";

export default async function AdminKasaPage() {
  const session = await requireAdmin();
  const supabase = await createAdminClient();
  const { settings } = await getBusinessSettings();
  const { dateStr: todayStr } = getTodayInTimezone(settings.timezone);

  let appointments: Appointment[] = [];
  let barbers: Barber[] = [];
  let kasaEntries: KasaEntry[] = [];

  if (supabase) {
    const [apptsRes, barbersRes, kasaRes] = await Promise.all([
      supabase
        .from("appointments")
        .select("*, service:services(id, name, price, duration_minutes)")
        .order("appointment_date", { ascending: false }),
      supabase.from("barbers").select("*").order("name", { ascending: true }),
      supabase
        .from("kasa_entries")
        .select("*")
        .order("entry_date", { ascending: false }),
    ]);

    barbers = (barbersRes.data ?? []) as Barber[];
    const barberMap = new Map(barbers.map((b) => [b.id, b.name]));

    appointments = ((apptsRes.data ?? []) as Appointment[]).map((a) => {
      const mappedName = a.barber_id ? barberMap.get(a.barber_id) ?? null : null;
      const noteMatch =
        !mappedName && a.admin_note
          ? a.admin_note.match(/^(.+?)\s+tarafından\s+(?:eklendi|tamamlandı)/i)
          : null;
      return {
        ...a,
        barber_name: mappedName ?? (noteMatch ? noteMatch[1].trim() : null),
      };
    });
    kasaEntries = ((kasaRes.data ?? []) as KasaEntry[]).map((k) => ({
      ...k,
      barber_name: k.barber_id ? barberMap.get(k.barber_id) ?? null : null,
    }));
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
