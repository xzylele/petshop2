import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderActions } from "@/components/admin/order-actions";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUS, formatThaiDate, type OrderStatus } from "@/lib/orders";
import { PAYMENT_SLIPS_BUCKET } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import type { AddressInput } from "@/lib/validations/checkout";

type Order = {
  id: string;
  user_id: string;
  status: OrderStatus;
  created_at: string;
  paid_at: string | null;
  subtotal_satang: number;
  shipping_satang: number;
  discount_code: string | null;
  discount_satang: number;
  total_satang: number;
  amount_due_satang: number;
  payment_method: "promptpay" | "card" | null;
  payment_ref: string | null;
  slip_path: string | null;
  paid_out_at: string | null;
  payout_ref: string | null;
  shops: { name: string; slug: string; phone: string | null } | null;
  visit_date: string | null;
  tracking_number: string | null;
  shipping_address: AddressInput | null;
  order_items: {
    id: string;
    product_name: string;
    variant_name: string | null;
    quantity: number;
    unit_price_satang: number;
    charge_satang: number;
    is_deposit: boolean;
    kind: "pet" | "supply";
    product_id: string | null;
  }[];
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/** One order with what to do next. Sellers get ship/complete; admins also cancel/refund. */
export async function OrderDetail({ id, isAdmin, productBasePath }: { id: string; isAdmin: boolean; productBasePath: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("*, shops(name, slug, phone), order_items(id, product_name, variant_name, quantity, unit_price_satang, charge_satang, is_deposit, kind, product_id)")
    .eq("id", id)
    .maybeSingle<Order>();
  if (!order) notFound();

  const { data: contacts } = await supabase.rpc("order_customer_contacts", { p_order_ids: [order.id] });
  const contact = (contacts as { email: string; full_name: string | null; phone: string | null }[] | null)?.[0];
  const email = contact?.email;
  const profile = contact;
  const address = order.shipping_address;
  const status = ORDER_STATUS[order.status];
  const hasSupply = order.order_items.some((i) => i.kind === "supply");
  const hasPet = order.order_items.some((i) => i.kind === "pet");
  const remaining = order.total_satang - order.amount_due_satang;
  // Slips are readable by the customer and admins only (storage policy)
  const { data: slip } =
    isAdmin && order.slip_path
      ? await supabase.storage.from(PAYMENT_SLIPS_BUCKET).createSignedUrl(order.slip_path, 600)
      : { data: null };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-3xl font-bold">{order.id.slice(0, 8).toUpperCase()}</h1>
        <Badge variant={status.variant}>{status.label}</Badge>
        {order.shops && <span className="text-muted-foreground">ร้าน {order.shops.name}</span>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="space-y-4 rounded-xl border bg-card p-6">
            <h2 className="text-xl font-bold">ต้องทำอะไรต่อ</h2>
            <OrderActions
              orderId={order.id}
              status={order.status}
              hasSupply={hasSupply}
              hasPet={hasPet}
              tracking={order.tracking_number}
              isAdmin={isAdmin}
              paidOut={Boolean(order.paid_out_at)}
            />
          </section>

          <section className="rounded-xl border bg-card p-6">
            <h2 className="mb-3 text-xl font-bold">รายการ</h2>
            <ul className="divide-y border-y text-sm">
              {order.order_items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2.5">
                  <span>
                    {item.product_id ? (
                      <Link href={`${productBasePath}/${item.product_id}`} className="hover:underline">
                        {item.product_name}
                      </Link>
                    ) : (
                      item.product_name
                    )}
                    {item.variant_name && <span className="text-secondary-foreground"> ({item.variant_name})</span>}
                    <span className="text-muted-foreground">
                      {item.is_deposit
                        ? ` · มัดจำ (ราคาเต็ม ${formatPrice(item.unit_price_satang)})`
                        : ` · ${formatPrice(item.unit_price_satang)} × ${item.quantity}`}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatPrice(item.charge_satang)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 text-sm">
              {order.shipping_satang > 0 && <Row label="ค่าจัดส่ง">{formatPrice(order.shipping_satang)}</Row>}
              {order.discount_satang > 0 && (
                <Row label={`ส่วนลด ${order.discount_code ?? ""} (ร้านออก)`}>−{formatPrice(order.discount_satang)}</Row>
              )}
              <Row label="ยอดรวมทั้งหมด">{formatPrice(order.total_satang)}</Row>
              <Row label="ชำระออนไลน์">
                <span className="font-semibold text-deep">{formatPrice(order.amount_due_satang)}</span>
              </Row>
              {remaining > 0 && <Row label="เก็บเพิ่มวันรับน้อง">{formatPrice(remaining)}</Row>}
            </dl>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border bg-card p-6 text-sm">
            <h2 className="mb-2 text-lg font-bold">ลูกค้า</h2>
            <dl className="divide-y">
              <Row label="อีเมล">{email ?? "—"}</Row>
              {profile?.full_name && <Row label="ชื่อ">{profile.full_name}</Row>}
              {profile?.phone && (
                <Row label={hasPet ? "โทรยืนยันนัด" : "โทร"}>
                  <a href={`tel:${profile.phone}`} className="font-medium hover:underline">
                    {profile.phone}
                  </a>
                </Row>
              )}
              {address?.phone && address.phone !== profile?.phone && (
                <Row label="โทรผู้รับพัสดุ">
                  <a href={`tel:${address.phone}`} className="font-medium hover:underline">
                    {address.phone}
                  </a>
                </Row>
              )}
              {order.visit_date && <Row label="นัดดูตัว">{formatThaiDate(order.visit_date)}</Row>}
            </dl>
          </section>

          {address && (
            <section className="rounded-xl border bg-card p-6 text-sm">
              <h2 className="mb-2 text-lg font-bold">ที่อยู่จัดส่ง</h2>
              <address className="leading-relaxed not-italic">
                {address.recipient_name}
                <br />
                {address.line1}
                <br />
                {address.subdistrict} {address.district}
                <br />
                {address.province} {address.postal_code}
              </address>
            </section>
          )}

          <section className="rounded-xl border bg-card p-6 text-sm">
            <h2 className="mb-2 text-lg font-bold">การชำระเงิน</h2>
            <dl className="divide-y">
              <Row label="สั่งเมื่อ">{formatThaiDate(order.created_at, true)}</Row>
              {order.paid_at && <Row label="ชำระเมื่อ">{formatThaiDate(order.paid_at, true)}</Row>}
              <Row label="วิธี">{order.payment_method === "card" ? "บัตร" : order.payment_method === "promptpay" ? "พร้อมเพย์" : "—"}</Row>
              {slip?.signedUrl && (
                <Row label="สลิป">
                  <a href={slip.signedUrl} target="_blank" rel="noreferrer" className="font-medium underline">
                    เปิดดูสลิป
                  </a>
                </Row>
              )}
              {order.status !== "pending" && order.status !== "cancelled" && order.status !== "refunded" && (
                <Row label="โอนเงินให้ร้าน">
                  {order.paid_out_at ? (
                    <>
                      {formatThaiDate(order.paid_out_at)}
                      {order.payout_ref && <span className="block font-mono text-xs">{order.payout_ref}</span>}
                    </>
                  ) : order.status === "completed" ? (
                    "รอโอน"
                  ) : (
                    "โอนหลังคำสั่งซื้อเสร็จสิ้น"
                  )}
                </Row>
              )}
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
