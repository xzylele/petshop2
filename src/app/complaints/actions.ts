"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { complaintError, TOPICS, type ComplaintStatus } from "@/lib/complaints";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

const openSchema = z.object({
  topic: z.enum(Object.keys(TOPICS) as [keyof typeof TOPICS, ...(keyof typeof TOPICS)[]], { error: "เลือกหัวข้อ" }),
  subject: z.string().trim().min(3, "หัวเรื่องสั้นเกินไป").max(150, "หัวเรื่องยาวเกินไป"),
  body: z.string().trim().min(10, "กรุณาเล่ารายละเอียดอย่างน้อย 10 ตัวอักษร").max(3000, "ยาวเกินไป (ไม่เกิน 3,000 ตัวอักษร)"),
  orderId: z.union([z.guid(), z.literal("")]).optional(),
});

/** Customer opens a complaint, then goes to its page. */
export async function openComplaint(input: unknown): Promise<Result> {
  const parsed = openSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("open_complaint", {
    p_topic: d.topic,
    p_subject: d.subject,
    p_body: d.body,
    p_order_id: d.orderId || null,
  });
  if (error || typeof id !== "string") return { ok: false, error: complaintError(error?.message ?? "") };
  redirect(`/account/complaints/${id}`);
}

const replySchema = z.object({
  id: z.guid(),
  body: z.string().trim().min(1, "พิมพ์ข้อความก่อน").max(3000, "ยาวเกินไป (ไม่เกิน 3,000 ตัวอักษร)"),
});

/** Customer, shop or admin writes in the thread. The database works out who is who. */
export async function replyComplaint(id: string, body: string): Promise<Result> {
  const parsed = replySchema.safeParse({ id, body });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reply_complaint", { p_complaint_id: parsed.data.id, p_body: parsed.data.body });
  if (error) return { ok: false, error: complaintError(error.message) };
  refresh();
  return { ok: true };
}

const statuses: ComplaintStatus[] = ["open", "in_progress", "resolved", "closed"];

export async function setComplaintStatus(id: string, status: ComplaintStatus): Promise<Result> {
  if (!z.guid().safeParse(id).success || !statuses.includes(status)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_complaint_status", { p_complaint_id: id, p_status: status });
  if (error) return { ok: false, error: complaintError(error.message) };
  refresh();
  return { ok: true };
}
