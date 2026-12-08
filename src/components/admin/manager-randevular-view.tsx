"use client";

import React from "react";
import { useManagerMode } from "./admin-theme";
import { AppointmentsManager } from "./appointments-manager";
import { BarberAgenda } from "./barber-agenda";
import type { Appointment, Barber, Service, WorkingHours } from "@/types/database";

export function ManagerRandevularView({
  allAppointments,
  barberAppointments,
  services,
  barbers,
  todayStr,
  workingHours,
  slotIntervalMinutes,
  barberName,
}: {
  allAppointments: Appointment[];
  barberAppointments: Appointment[];
  services: Service[];
  barbers: Barber[];
  todayStr: string;
  workingHours: WorkingHours;
  slotIntervalMinutes: number;
  barberName: string;
}) {
  const { activeMode } = useManagerMode();

  if (activeMode === "barber") {
    return (
      <BarberAgenda
        initialAppointments={barberAppointments}
        services={services}
        todayStr={todayStr}
        workingHours={workingHours}
        slotIntervalMinutes={slotIntervalMinutes}
        barberName={barberName}
      />
    );
  }

  return (
    <div className="space-y-6">
      <AppointmentsManager
        initialAppointments={allAppointments}
        services={services}
        barbers={barbers}
        panelRole="manager"
        todayStr={todayStr}
        workingHours={workingHours}
        slotIntervalMinutes={slotIntervalMinutes}
      />
    </div>
  );
}
