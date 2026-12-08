import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { getDevAppointments, getDevBarbers } from "@/lib/data/dev-store";
import { getActiveServices, getBusinessSettings } from "@/lib/data/public";
import { getTodayInTimezone } from "@/lib/utils/format";
import { AppointmentsManager } from "@/components/admin/appointments-manager";
import { BarberAgenda } from "@/components/admin/barber-agenda";
import { ManagerRandevularView } from "@/components/admin/manager-randevular-view";
import {
  isDeletedBarberTitle,
  type Appointment,
  type Barber,
} from "@/types/database";

export default async function AdminAppointmentsPage() {
  const session = await requireAdmin();
  if (session.panelRole === "kasa") {
    redirect("/admin/kasa");
  }
  const supabase = await createAdminClient();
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
        .order("name", { ascending: true }),
    ]);

    const allBarbers = (barbersRes.data ?? []) as Barber[];
    barbers = allBarbers.filter(
      (b) => b.is_active && !isDeletedBarberTitle(b.title)
    );
    const barberMap = new Map(allBarbers.map((b) => [b.id, b]));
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
        barber_deleted: matchedBarber
          ? isDeletedBarberTitle(matchedBarber.title)
          : false,
      };
    });
  } else {
    barbers = getDevBarbers().filter((b) => b.is_active);
    appointments = getDevAppointments();
  }

  if (session.canSwitchMode) {
    const barberAppointments = appointments.filter(
      (a) => !a.barber_id || a.barber_id === "barber-mustafa-kemal"
    );
    return (
      <ManagerRandevularView
        allAppointments={appointments}
        barberAppointments={barberAppointments}
        services={services}
        barbers={barbers}
        todayStr={todayStr}
        workingHours={settings.working_hours}
        slotIntervalMinutes={settings.slot_interval_minutes}
        barberName={session.displayName}
      />
    );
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
