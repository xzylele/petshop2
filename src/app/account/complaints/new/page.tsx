import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewComplaintForm, type OrderOption } from "@/components/complaints/new-complaint-form";
import { getCurrentUser } from "@/lib/auth";
import { shortId } from "@/lib/complaints";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "แจ้งปัญหาใหม่" };

type OrderRow = { id: string; created_at: string; shops: { name: string } | null };

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const order = (await searchParams).order;
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("id, created_at, shops(name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30)
    .overrideTypes<OrderRow[], { merge: false }>();
  const orders: OrderOption[] = (data ?? []).map((o) => ({
    id: o.id,
    label: `${shortId(o.id)} · ${o.shops?.name ?? "ร้านค้า"} · ${new Date(o.created_at).toLocaleDateString("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" })}`,
  }));
  return <NewComplaintForm orders={orders} defaultOrderId={typeof order === "string" ? order : undefined} />;
}

export default function NewComplaintPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/account/complaints" className="hover:underline">แจ้งปัญหา</Link> / เรื่องใหม่
      </p>
      <div>
        <h1 className="text-3xl font-bold">แจ้งปัญหาใหม่</h1>
        <p className="text-muted-foreground">ทีมงานจะตอบกลับภายใน 1-2 วันทำการ คุณจะได้รับแจ้งเตือนที่กระดิ่งด้านบน</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
