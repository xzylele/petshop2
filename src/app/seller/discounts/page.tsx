import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { DiscountActions } from "@/components/seller/discount-actions";
import { DiscountForm } from "@/components/seller/discount-form";
import { Badge } from "@/components/ui/badge";
import { describeDiscount, discountState, STATE_LABEL, type DiscountCode } from "@/lib/discounts";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "โค้ดส่วนลด" };

const day = (iso: string) => new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" });

async function now() {
  await io();
  return Date.now();
}

async function Codes() {
  const supabase = await createClient();
  // RLS: only this seller's shop's codes
  const { data, error } = await supabase
    .from("discount_codes")
    .select("*")
    .order("created_at", { ascending: false })
    .overrideTypes<DiscountCode[], { merge: false }>();
  if (error) return <p className="text-destructive">ระบบโค้ดส่วนลดยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)</p>;
  if (data.length === 0) return <p className="rounded-xl border bg-card p-6 text-muted-foreground">ยังไม่มีโค้ดส่วนลด</p>;

  const t = await now();
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="p-3 font-medium">โค้ด</th>
            <th className="p-3 font-medium">ส่วนลด</th>
            <th className="p-3 font-medium">เงื่อนไข</th>
            <th className="p-3 font-medium">ใช้ไปแล้ว</th>
            <th className="p-3 font-medium">ช่วงเวลา</th>
            <th className="p-3 font-medium">สถานะ</th>
            <th className="p-3"><span className="sr-only">จัดการ</span></th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.map((d) => {
            const state = discountState(d, t);
            return (
              <tr key={d.id}>
                <td className="p-3 font-mono font-semibold">{d.code}</td>
                <td className="p-3">{describeDiscount(d)}</td>
                <td className="p-3 text-muted-foreground">
                  {d.min_subtotal_satang > 0 ? `ขั้นต่ำ ${formatPrice(d.min_subtotal_satang)}` : "ไม่มีขั้นต่ำ"}
                  {d.once_per_customer && <><br />คนละครั้ง</>}
                </td>
                <td className="p-3 tabular-nums">
                  {d.used_count}
                  {d.usage_limit != null && <span className="text-muted-foreground"> / {d.usage_limit}</span>}
                </td>
                <td className="p-3 text-muted-foreground">
                  {d.starts_at || d.ends_at
                    ? `${d.starts_at ? day(d.starts_at) : "ตอนนี้"} – ${d.ends_at ? day(d.ends_at) : "ไม่หมดอายุ"}`
                    : "ไม่กำหนด"}
                </td>
                <td className="p-3">
                  <Badge variant={state === "active" ? "secondary" : "outline"}>{STATE_LABEL[state]}</Badge>
                </td>
                <td className="p-3">
                  <DiscountActions id={d.id} code={d.code} active={d.is_active} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function SellerDiscountsPage() {
  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">โค้ดส่วนลด</h1>
        <p className="text-muted-foreground">ลูกค้ากรอกโค้ดตอนชำระเงิน ใช้ลดได้เฉพาะสินค้าของร้านคุณ</p>
      </div>
      <DiscountForm />
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Codes />
      </Suspense>
    </>
  );
}
