import { createClient } from "@/lib/supabase/server";

export * from "@/lib/complaint-labels";
import type { ComplaintRow, ComplaintMessage, ComplaintStatus } from "@/lib/complaint-labels";

const FIELDS = "id, user_id, order_id, shop_id, topic, subject, status, created_at, updated_at, shops(name)";

/** RLS decides what's visible; the filter narrows it to one point of view. */
export async function listComplaints(filter: { userId?: string; shopId?: string; status?: ComplaintStatus }) {
  const supabase = await createClient();
  let q = supabase.from("complaints").select(FIELDS).order("updated_at", { ascending: false }).limit(200);
  if (filter.userId) q = q.eq("user_id", filter.userId);
  if (filter.shopId) q = q.eq("shop_id", filter.shopId);
  if (filter.status) q = q.eq("status", filter.status);
  const { data, error } = await q.overrideTypes<ComplaintRow[], { merge: false }>();
  return error ? null : data;
}

export async function getComplaint(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [{ data: complaint }, { data: messages }] = await Promise.all([
    supabase.from("complaints").select(FIELDS).eq("id", id).maybeSingle<ComplaintRow>(),
    supabase
      .from("complaint_messages")
      .select("id, author_role, body, created_at")
      .eq("complaint_id", id)
      .order("created_at")
      .overrideTypes<ComplaintMessage[], { merge: false }>(),
  ]);
  if (!complaint) return null;
  return { complaint, messages: messages ?? [] };
}

