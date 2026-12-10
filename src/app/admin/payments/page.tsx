import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SlipReview } from "@/components/admin/slip-review";
import { formatPrice } from "@/lib/format";
import { PAYMENT_SLIPS_BUCKET } from "@/lib/images";
import { formatThaiDate } from "@/lib/orders";
import { getPaymentSettings } from "@/lib/payments/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "ตรวจสลิป" };

type PendingOrder = {
  id: string;
  checkout_id: string;
  amount_due_satang: number;
  slip_path: string | null;
  slip_submitted_at: string | null;
  created_at: string;
  shops: { name: string } | null;
};

type Checkout = { id: string; orders: PendingOrder[]; total: number; slipPath: string | null; submittedAt: string | null };

function group(orders: PendingOrder[]) {
  const map = new Map<string, Checkout>();
  for (const o of orders) {
    const c = map.get(o.checkout_id) ?? { id: o.checkout_id, orders: [], total: 0, slipPath: o.slip_path, submittedAt: o.slip_submitted_at };
    c.orders.push(o);
    c.total += o.amount_due_satang;
    map.set(o.checkout_id, c);
  }
  return [...map.values()];
}

async function Payments() {
  const supabase = await createClient();
  const [{ data, error }, settings] = await Promise.all([
    supabase
      .from("orders")
      .select("id, checkout_id, amount_due_satang, slip_path, slip_submitted_at, created_at, shops(name)")
      .eq("status", "pending")
      .order("created_at")
      .limit(300)
      .overrideTypes<PendingOrder[], { merge: false }>(),
    getPaymentSettings(),
  ]);
  if (error) {
    return (
      <p className="text-destructive">
        โหลดไม่สำเร็จ{error.code === "42703" ? " (ยังไม่ได้รัน SQL พร้อมเพย์)" : `: ${error.message}`}
      </p>
    );
  }

  const toReview = group(data.filter((o) => o.slip_submitted_at)).sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
  const waiting = group(data.filter((o) => !o.slip_submitted_at));

  const [contacts, slips] = await Promise.all([
    toReview.length
      ? supabase.rpc("order_customer_contacts", { p_order_ids: toReview.map((c) => c.orders[0].id) })
      : Promise.resolve({ data: [] }),
    Promise.all(
      toReview.map((c) =>
        c.slipPath
          ? supabase.storage.from(PAYMENT_SLIPS_BUCKET).createSignedUrl(c.slipPath, 600).then((r) => r.data?.signedUrl ?? null)
          : null,
      ),
    ),
  ]);
  const contactOf = new Map(
    ((contacts.data ?? []) as { order_id: string; email: string; full_name: string | null; phone: string | null }[]).map((c) => [c.order_id, c]),
  );

  return (
    <>
      {!settings.promptpayId && (
        <p className="rounded-lg bg-gold p-4 text-sm text-gold-foreground">
          ยังไม่ได้ตั้งเลขพร้อมเพย์ ลูกค้าจะสั่งซื้อไม่ได้จนกว่าจะตั้งค่า{" "}
          <Link href="/admin/settings" className="font-semibold underline">ไปตั้งค่า</Link>
        </p>
      )}

      {toReview.length === 0 ? (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">ไม่มีสลิปรอตรวจ</p>
      ) : (
        <ul className="space-y-4">
          {toReview.map((c, i) => {
            const who = contactOf.get(c.orders[0].id);
            const slipUrl = slips[i];
            return (
              <li key={c.id} className="grid gap-5 rounded-xl border bg-card p-5 sm:grid-cols-[180px_1fr]">
                {slipUrl ? (
                  <a href={slipUrl} target="_blank" rel="noreferrer" className="block" title="เปิดสลิปขนาดเต็ม">
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                    <img src={slipUrl} alt="สลิปการโอน" className="max-h-72 w-full rounded-lg border object-contain" />
                  </a>
                ) : (
                  <p className="text-sm text-muted-foreground">เปิดสลิปไม่ได้</p>
                )}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{who?.full_name || who?.email || "ลูกค้า"}</p>
                      <p className="text-sm text-muted-foreground">
                        {who?.phone ?? ""} {who?.email && who.full_name ? `· ${who.email}` : ""}
                      </p>
                      <p className="text-sm text-muted-foreground">ส่งสลิปเมื่อ {c.submittedAt ? formatThaiDate(c.submittedAt, true) : "—"}</p>
                    </div>
                    <p className="text-right">
                      <span className="block text-sm text-muted-foreground">ยอดที่ต้องได้รับ</span>
                      <span className="font-heading text-2xl font-bold text-deep">{formatPrice(c.total)}</span>
                    </p>
                  </div>
                  <ul className="divide-y rounded-lg border text-sm">
                    {c.orders.map((o) => (
                      <li key={o.id} className="flex justify-between gap-3 px-3 py-2">
                        <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                          {o.shops?.name ?? "ร้านค้า"} · <span className="font-mono">{o.id.slice(0, 8).toUpperCase()}</span>
                        </Link>
                        <span className="tabular-nums">{formatPrice(o.amount_due_satang)}</span>
                      </li>
                    ))}
                  </ul>
                  <SlipReview checkoutId={c.id} totalSatang={c.total} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {waiting.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">รอลูกค้าโอน ({waiting.length})</h2>
          <p className="text-sm text-muted-foreground">
            ยังไม่ส่งสลิป ระบบคืนสต็อกเองเมื่อเลยเวลาไป 30 นาที ถ้าลูกค้าบอกว่าโอนแล้วแต่ส่งสลิปไม่ได้ เปิดคำสั่งซื้อเพื่อติดต่อ
          </p>
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {waiting.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-3 p-3">
                <Link href={`/admin/orders/${c.orders[0].id}`} className="hover:underline">
                  {c.orders.map((o) => o.shops?.name ?? "ร้านค้า").join(", ")}
                </Link>
                <span className="text-muted-foreground">สั่งเมื่อ {formatThaiDate(c.orders[0].created_at, true)}</span>
                <span className="tabular-nums">{formatPrice(c.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function AdminPaymentsPage() {
  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">ตรวจสลิป</h1>
        <p className="text-sm text-muted-foreground">
          เปิดแอปธนาคารเช็กว่าเงินเข้าตรงยอดและเวลาในสลิปก่อนกดยืนยัน สลิปปลอมทำได้ง่าย อย่าดูแค่รูป
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Payments />
      </Suspense>
    </>
  );
}
