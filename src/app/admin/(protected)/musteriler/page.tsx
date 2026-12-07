import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { getDevAppointments } from "@/lib/data/dev-store";
import { getBusinessSettings } from "@/lib/data/public";
import { getTodayInTimezone } from "@/lib/utils/format";
import { BarberCustomers } from "@/components/admin/barber-customers";
import type { Appointment } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminBarberCustomersPage() {
  const session = await requireAdmin();
  if (session.panelRole === "kasa") {
    redirect("/admin/kasa");
  }

  const [{ settings }, supabase] = await Promise.all([
    getBusinessSettings(),
    createAdminClient(),
  ]);
  const { dateStr: todayStr } = getTodayInTimezone(settings.timezone);

  let appointments: Appointment[] = [];

  if (supabase) {
    const { data } = await supabase
      .from("appointments")
      .select("*, service:services(id, name, price, duration_minutes)")
      .order("appointment_date", { ascending: false })
      .order("start_time", { ascending: false });
    appointments = (data ?? []) as Appointment[];
  } else {
    appointments = getDevAppointments();
  }

  const barberAppointments =
    session.panelRole === "barber" && session.barberId
      ? session.canSwitchMode
        ? appointments.filter(
            (a) => !a.barber_id || a.barber_id === session.barberId
          )
        : appointments.filter((a) => a.barber_id === session.barberId)
      : appointments;

  return (
    <BarberCustomers
      appointments={barberAppointments}
      barberName={session.displayName}
      todayStr={todayStr}
    />
  );
}
