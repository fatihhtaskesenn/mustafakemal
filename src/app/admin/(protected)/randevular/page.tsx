import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { getDevAppointments, getDevBarbers } from "@/lib/data/dev-store";
import { getActiveServices, getBusinessSettings } from "@/lib/data/public";
import { getTodayInTimezone } from "@/lib/utils/format";
import { AppointmentsManager } from "@/components/admin/appointments-manager";
import { BarberAgenda } from "@/components/admin/barber-agenda";
import type { Appointment, Barber } from "@/types/database";

export default async function AdminAppointmentsPage() {
  const session = await requireAdmin();
  if (session.panelRole === "kasa") {
    redirect("/admin/kasa");
  }
  const supabase = await createClient();
  const [{ settings }, services] = await Promise.all([
    getBusinessSettings(),
    getActiveServices(),
  ]);
  const { dateStr: todayStr } = getTodayInTimezone(settings.timezone);

  let barbers: Barber[] = [];
  let appointments: Appointment[] = [];

  if (supabase) {
    const [apptsRes, barbersRes] = await Promise.all([
      supabase
        .from("appointments")
        .select("*, service:services(id, name, price, duration_minutes)")
        .order("appointment_date", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("barbers")
        .select("*")
        .eq("is_active", true)
        .order("name", { ascending: true }),
    ]);

    barbers = (barbersRes.data ?? []) as Barber[];
    const barberMap = new Map(barbers.map((b) => [b.id, b.name]));
    appointments = ((apptsRes.data ?? []) as Appointment[]).map((a) => ({
      ...a,
      barber_name: a.barber_id ? barberMap.get(a.barber_id) ?? null : null,
    }));
  } else {
    barbers = getDevBarbers().filter((b) => b.is_active);
    appointments = getDevAppointments();
  }

  // Each barber sees strictly their own manual calendar; Sistem (manager) sees all
  const visibleAppointments =
    session.panelRole === "barber" && session.barberId
      ? appointments.filter((a) => a.barber_id === session.barberId)
      : appointments;

  if (session.panelRole === "barber") {
    return (
      <BarberAgenda
        initialAppointments={visibleAppointments}
        services={services}
        todayStr={todayStr}
        workingHours={settings.working_hours}
        slotIntervalMinutes={settings.slot_interval_minutes}
        barberName={session.displayName}
      />
    );
  }

  return (
    <div className="space-y-6">
      <AppointmentsManager
        initialAppointments={visibleAppointments}
        services={services}
        barbers={barbers}
        panelRole={session.panelRole}
        todayStr={todayStr}
        workingHours={settings.working_hours}
        slotIntervalMinutes={settings.slot_interval_minutes}
      />
    </div>
  );
}
