import { requireManager } from "@/lib/auth/admin";
import {
  getBusinessSettings,
  getSpecialClosedDates,
} from "@/lib/data/public";
import { SettingsManager } from "@/components/admin/settings-manager";

export default async function AdminSettingsPage() {
  await requireManager();
  const [{ settings }, closedDates] = await Promise.all([
    getBusinessSettings(),
    getSpecialClosedDates(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">
          İşletme & Randevu Ayarları
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Çalışma saatleri, randevu kuralları, iletişim bilgileri ve özel tatil
          günlerini yönetin.
        </p>
      </div>
      <SettingsManager settings={settings} closedDates={closedDates} />
    </div>
  );
}
