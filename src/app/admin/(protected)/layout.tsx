import React from "react";
import { requireAdmin } from "@/lib/auth/admin";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminMobileBottomNav } from "@/components/admin/admin-mobile-nav";
import { AdminAppointmentNotifier } from "@/components/admin/admin-appointment-notifier";
import { AdminThemeProvider } from "@/components/admin/admin-theme";

export const dynamic = "force-dynamic";

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();

  return (
    <AdminThemeProvider
      initialManagerMode={session.managerMode}
      canSwitchMode={session.canSwitchMode}
    >
      <AdminSidebar
        userEmail={session.user.email}
        panelRole={session.panelRole}
        displayName={session.displayName}
        canSwitchMode={session.canSwitchMode}
        managerMode={session.managerMode}
      />
      <main className="flex-1 overflow-x-hidden px-3 py-4 pb-28 sm:p-6 sm:pb-28 lg:p-8 max-w-7xl w-full mx-auto">
        {session.panelRole === "barber" && <AdminAppointmentNotifier />}
        {children}
      </main>
      <AdminMobileBottomNav panelRole={session.panelRole} />
    </AdminThemeProvider>
  );
}
