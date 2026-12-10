import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUS, formatThaiDate, type OrderStatus } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

// "todo" = orders the shop has to act on
const FILTERS = [
  { key: "todo", label: "ต้องจัดการ", statuses: ["paid", "reserved"] },
  { key: "pending", label: "รอชำระ", statuses: ["pending"] },
  { key: "shipped", label: "จัดส่งแล้ว", statuses: ["shipped"] },
  { key: "done", label: "เสร็จสิ้น", statuses: ["completed"] },
  { key: "cancelled", label: "ยกเลิก/คืนเงิน", statuses: ["cancelled", "refunded"] },
  { key: "all", label: "ทั้งหมด", statuses: null },
] as const satisfies readonly { key: string; label: string; statuses: readonly OrderStatus[] | null }[];

type Row = {
  id: string;
  status: OrderStatus;
  created_at: string;
  amount_due_satang: number;
  visit_date: string | null;
  shipping_address: { recipient_name?: string } | null;
  shops: { name: string } | null;
  order_items: { product_name: string; variant_name: string | null; quantity: number }[];
};

/** Orders of one shop (seller), or of every shop with a shop column (admin). */
export async function OrderTable({ status, shopId, basePath }: { status?: string; shopId?: string; basePath: string }) {
  const filter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id, status, created_at, amount_due_satang, visit_date, shipping_address, shops(name), order_items(product_name, variant_name, quantity)")
    .order("created_at", { ascending: filter.key === "todo" })
    .limit(100);
  if (filter.statuses) query = query.in("status", [...filter.statuses]);
  if (shopId) query = query.eq("shop_id", shopId);
  const { data: orders, error } = await query.overrideTypes<Row[], { merge: false }>();

  const orderIds = (orders ?? []).map((o) => o.id);
  const { data: contacts } = orderIds.length
    ? await supabase.rpc("order_customer_contacts", { p_order_ids: orderIds })
    : { data: [] };
  const contactOf = new Map(
    ((contacts ?? []) as { order_id: string; email: string; phone: string | null }[]).map((c) => [c.order_id, c]),
  );

  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="กรองตามสถานะ">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "todo" ? basePath : `${basePath}?status=${f.key}`}
            aria-current={f.key === filter.key ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              f.key === filter.key ? "border-deep bg-deep text-deep-foreground" : "border-line hover:bg-secondary",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {error ? (
        <p className="text-destructive">
          โหลดคำสั่งซื้อไม่สำเร็จ: {error.message}
        </p>
      ) : !orders.length ? (
        <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">ไม่มีคำสั่งซื้อในหมวดนี้</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th className="p-3 font-medium">เลขที่ / วันที่</th>
                <th className="p-3 font-medium">ลูกค้า</th>
                {!shopId && <th className="p-3 font-medium">ร้าน</th>}
                <th className="p-3 font-medium">สินค้า</th>
                <th className="p-3 text-right font-medium">ชำระแล้ว</th>
                <th className="p-3 font-medium">สถานะ</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {orders.map((o) => {
                const items = o.order_items.map((i) => {
                  const name = i.variant_name ? `${i.product_name} (${i.variant_name})` : i.product_name;
                  return i.quantity > 1 ? `${name} ×${i.quantity}` : name;
                });
                return (
                  <tr key={o.id}>
                    <td className="p-3">
                      <p className="font-mono font-semibold">{o.id.slice(0, 8).toUpperCase()}</p>
                      <p className="text-xs text-muted-foreground">{formatThaiDate(o.created_at, true)}</p>
                    </td>
                    <td className="p-3">
                      <p>{o.shipping_address?.recipient_name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">{contactOf.get(o.id)?.email ?? ""}</p>
                      {contactOf.get(o.id)?.phone && (
                        <p className="text-xs text-muted-foreground">{contactOf.get(o.id)?.phone}</p>
                      )}
                    </td>
                    {!shopId && <td className="p-3">{o.shops?.name ?? "—"}</td>}
                    <td className="max-w-64 p-3">
                      <p className="truncate">{items.join(", ")}</p>
                      {o.visit_date && (
                        <p className="text-xs text-muted-foreground">นัดดูตัว {formatThaiDate(o.visit_date)}</p>
                      )}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {o.status === "pending" ? "—" : formatPrice(o.amount_due_satang)}
                    </td>
                    <td className="p-3">
                      <Badge variant={ORDER_STATUS[o.status].variant}>{ORDER_STATUS[o.status].label}</Badge>
                    </td>
                    <td className="p-3 text-right">
                      <Link href={`${basePath}/${o.id}`} className="font-medium text-secondary-foreground hover:underline">
                        จัดการ →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
