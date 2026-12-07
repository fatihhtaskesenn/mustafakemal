import { requireManager } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { ServicesManager } from "@/components/admin/services-manager";
import type { Service } from "@/types/database";

export default async function AdminServicesPage() {
  await requireManager();
  const supabase = await createAdminClient();
  const { data } = supabase
    ? await supabase
        .from("services")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Hizmetler</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Hizmetlerinizi, fiyatlarını ve işlem sürelerini yönetin.
        </p>
      </div>
      <ServicesManager initialServices={(data ?? []) as Service[]} />
    </div>
  );
}
