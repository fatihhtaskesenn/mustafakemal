import { requireManager } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { getDevBarbers } from "@/lib/data/dev-store";
import { BarbersManager } from "@/components/admin/barbers-manager";
import type { Barber } from "@/types/database";
import { isDeletedBarberTitle } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminBarbersPage() {
  await requireManager();
  const supabase = await createAdminClient();

  const rawBarbers: Barber[] = supabase
    ? ((
        await supabase
          .from("barbers")
          .select("*")
          .order("name", { ascending: true })
      ).data ?? []) as Barber[]
    : getDevBarbers();

  const barbers = rawBarbers.filter((b) => !isDeletedBarberTitle(b.title));

  return <BarbersManager initialBarbers={barbers} />;
}
