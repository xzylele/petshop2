import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type Notification = {
  id: string;
  kind: "back_in_stock" | "complaint" | "order" | "system";
  title: string;
  body: string | null;
  link: string | null;
  created_at: string;
  read_at: string | null;
};

/** Unread count for the header bell. 0 when signed out or before the SQL is run. */
export async function getUnreadCount(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return error ? 0 : (count ?? 0);
}
