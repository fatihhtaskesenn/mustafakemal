import { requireManager } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { MessagesManager } from "@/components/admin/messages-manager";
import type { ContactMessage } from "@/types/database";

export default async function AdminMessagesPage() {
  await requireManager();
  const supabase = await createAdminClient();
  const { data } = supabase
    ? await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Mesajlar</h1>
        <p className="text-sm text-ink-secondary mt-1">
          İletişim formundan gelen müşteri mesajlarını yönetin.
        </p>
      </div>
      <MessagesManager initialMessages={(data ?? []) as ContactMessage[]} />
    </div>
  );
}
