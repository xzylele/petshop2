import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PayoutButton } from "@/components/admin/payout-button";
import { formatPrice } from "@/lib/format";
import { formatThaiDate } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "โอนเงินให้ร้าน" };

type Due = {
  id: string;
  shop_id: string;
  amount_due_satang: number;
  completed_at: string;
  shops: { name: string } | null;
};

/** Days after completion before a shop is paid: the window customers have to report a problem. The database enforces it too. */
const HOLD_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** When an order's money may go to the shop */
async function releaseTimes(orders: Due[]) {
  const now = Date.now();
  return new Map(
    orders.map((o) => {
      const at = new Date(o.completed_at).getTime() + HOLD_DAYS * DAY_MS;
      return [o.id, { at, ready: at <= now }];
    }),
  );
}

type Paid = { id: string; amount_due_satang: number; paid_out_at: string; payout_ref: string | null; shops: { name: string } | null };

async function Payouts() {
  const supabase = await createClient();
  // What the platform collected for orders the customer has received
  const [{ data: due, error }, { data: paid }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, shop_id, amount_due_satang, completed_at, shops(name)")
      .eq("status", "completed")
      .is("paid_out_at", null)
      .order("completed_at")
      .overrideTypes<Due[], { merge: false }>(),
    supabase
      .from("orders")
      .select("id, amount_due_satang, paid_out_at, payout_ref, shops(name)")
      .not("paid_out_at", "is", null)
      .order("paid_out_at", { ascending: false })
      .limit(100)
      .overrideTypes<Paid[], { merge: false }>(),
  ]);

  if (error) return <p className="text-destructive">โหลดไม่สำเร็จ: {error.message}</p>;

  const release = await releaseTimes(due);
  const byShop = new Map<string, { name: string; orders: Due[]; ready: Due[]; readyTotal: number; heldTotal: number; nextRelease: number | null }>();
  for (const o of due) {
    const entry = byShop.get(o.shop_id) ?? { name: o.shops?.name ?? "ร้านค้า", orders: [], ready: [], readyTotal: 0, heldTotal: 0, nextRelease: null };
    const r = release.get(o.id)!;
    entry.orders.push(o);
    if (r.ready) {
      entry.ready.push(o);
      entry.readyTotal += o.amount_due_satang;
    } else {
      entry.heldTotal += o.amount_due_satang;
      entry.nextRelease = entry.nextRelease === null ? r.at : Math.min(entry.nextRelease, r.at);
    }
    byShop.set(o.shop_id, entry);
  }
  const shopIds = [...byShop.keys()];
  const { data: accounts } = shopIds.length
    ? await supabase.from("shop_payout_accounts").select("shop_id, bank_name, account_name, account_number").in("shop_id", shopIds)
    : { data: [] };
  const accountOf = new Map((accounts ?? []).map((a) => [a.shop_id as string, a]));

  // Group history by transfer reference
  const history = new Map<string, { shop: string; at: string; total: number; count: number }>();
  for (const p of paid ?? []) {
    const key = `${p.shops?.name}|${p.payout_ref}`;
    const h = history.get(key) ?? { shop: p.shops?.name ?? "ร้านค้า", at: p.paid_out_at, total: 0, count: 0 };
    h.total += p.amount_due_satang;
    h.count += 1;
    history.set(key, h);
  }

  return (
    <>
      {byShop.size === 0 ? (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">ไม่มียอดค้างโอน</p>
      ) : (
        <ul className="space-y-4">
          {[...byShop.entries()].map(([shopId, s]) => {
            const account = accountOf.get(shopId);
            return (
              <li key={shopId} className="space-y-4 rounded-xl border bg-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <Link href={`/admin/shops/${shopId}`} className="text-lg font-bold hover:underline">
                      {s.name}
                    </Link>
                    <p className="text-sm text-muted-foreground">{s.orders.length} คำสั่งซื้อที่เสร็จสิ้นแล้ว</p>
                  </div>
                  <div className="text-right">
                    <span className="block text-sm text-muted-foreground">พร้อมโอน</span>
                    <span className="font-heading text-2xl font-bold text-deep">{formatPrice(s.readyTotal)}</span>
                    {s.heldTotal > 0 && s.nextRelease !== null && (
                      <span className="block text-sm text-muted-foreground">
                        รอครบ {HOLD_DAYS} วันอีก {formatPrice(s.heldTotal)} · ก้อนแรกโอนได้ {formatThaiDate(new Date(s.nextRelease).toISOString())}
                      </span>
                    )}
                  </div>
                </div>
                {account ? (
                  <p className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
                    {account.bank_name} · {account.account_name} · <span className="font-mono">{account.account_number}</span>
                  </p>
                ) : (
                  <p className="rounded-lg bg-gold p-3 text-sm text-gold-foreground">ร้านยังไม่ได้ใส่บัญชีรับเงิน ติดต่อร้านก่อนโอน</p>
                )}
                <details className="text-sm">
                  <summary className="cursor-pointer text-muted-foreground">ดูรายการคำสั่งซื้อ</summary>
                  <ul className="mt-2 divide-y">
                    {s.orders.map((o) => (
                      <li key={o.id} className="flex justify-between py-1.5">
                        <Link href={`/admin/orders/${o.id}`} className="font-mono hover:underline">
                          {o.id.slice(0, 8).toUpperCase()}
                        </Link>
                        <span className="text-muted-foreground">
                          {release.get(o.id)!.ready ? "พร้อมโอน" : `โอนได้ ${formatThaiDate(new Date(release.get(o.id)!.at).toISOString())}`}
                        </span>
                        <span className="tabular-nums">{formatPrice(o.amount_due_satang)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                {account && s.ready.length > 0 && (
                  <PayoutButton orderIds={s.ready.map((o) => o.id)} totalSatang={s.readyTotal} shopName={s.name} />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {history.size > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">โอนล่าสุด</h2>
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {[...history.entries()].map(([key, h]) => (
              <li key={key} className="flex flex-wrap justify-between gap-3 p-3">
                <span className="font-medium">{h.shop}</span>
                <span className="font-mono text-muted-foreground">{key.split("|")[1]}</span>
                <span className="text-muted-foreground">{formatThaiDate(h.at)} · {h.count} รายการ</span>
                <span className="tabular-nums">{formatPrice(h.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function AdminPayoutsPage() {
  return (
    <>
      <div>
        <h1 className="text-3xl font-bold">โอนเงินให้ร้าน</h1>
        <p className="text-sm text-muted-foreground">
          ยอดจากคำสั่งซื้อที่เสร็จสิ้นครบ 7 วันแล้ว (ช่วงที่ลูกค้าแจ้งปัญหาได้) โอนผ่านแอปธนาคารก่อน แล้วค่อยบันทึกเลขอ้างอิงที่นี่
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Payouts />
      </Suspense>
    </>
  );
}
