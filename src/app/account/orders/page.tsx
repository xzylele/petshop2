import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, Package, Star, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PendingOrderActions } from "@/components/shop/pending-order-actions";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUS, formatThaiDate, type OrderStatus } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "คำสั่งซื้อของฉัน" };

type Order = {
  id: string;
  checkout_id: string;
  status: OrderStatus;
  created_at: string;
  total_satang: number;
  amount_due_satang: number;
  shipping_satang: number;
  discount_code: string | null;
  discount_satang: number;
  visit_date: string | null;
  tracking_number: string | null;
  expires_at: string | null;
  slip_submitted_at: string | null;
  slip_note: string | null;
  shops: { name: string; slug: string } | null;
  order_items: {
    id: string;
    product_id: string | null;
    product_name: string;
    variant_name: string | null;
    quantity: number;
    unit_price_satang: number;
    charge_satang: number;
    is_deposit: boolean;
    products: { slug: string } | null;
  }[];
};

async function loadOrders() {
  const supabase = await createClient();
  const [{ data: claims }, { data, error }] = await Promise.all([
    supabase.auth.getClaims(),
    // RLS: customers only get their own orders
    supabase
      .from("orders")
      .select(
        "id, checkout_id, status, created_at, total_satang, amount_due_satang, shipping_satang, discount_code, discount_satang, visit_date, tracking_number, expires_at, slip_submitted_at, slip_note, shops(name, slug), order_items(id, product_id, product_name, variant_name, quantity, unit_price_satang, charge_satang, is_deposit, products(slug))",
      )
      .order("created_at", { ascending: false })
      .limit(50)
      .overrideTypes<Order[], { merge: false }>(),
  ]);
  if (error) return { orders: null, myRatings: new Map<string, number>() };

  const userId = claims?.claims?.sub;
  const completedProductIds = [
    ...new Set(
      data
        .filter((o) => o.status === "completed")
        .flatMap((o) => o.order_items.map((i) => i.product_id))
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const myRatings = new Map<string, number>();
  if (userId && completedProductIds.length > 0) {
    const { data: reviews } = await supabase
      .from("reviews")
      .select("product_id, rating")
      .eq("user_id", userId)
      .in("product_id", completedProductIds)
      .overrideTypes<{ product_id: string; rating: number }[], { merge: false }>();
    for (const r of reviews ?? []) myRatings.set(r.product_id, r.rating);
  }

  // Stock is released 30 minutes after expiry (grace for late slips); until then it can still be paid
  const now = Date.now();
  return {
    orders: data.map((o) => ({
      ...o,
      expired: o.status === "pending" && o.expires_at !== null && Date.parse(o.expires_at) + 30 * 60_000 < now,
    })),
    myRatings,
  };
}

// Sign-in is enforced by proxy.ts (/account is a protected prefix)
async function OrderList() {
  const { orders, myRatings } = await loadOrders();

  if (!orders) return <p className="text-destructive">โหลดคำสั่งซื้อไม่สำเร็จ ลองใหม่อีกครั้ง</p>;

  if (!orders.length) {
    return (
      <div className="space-y-4 rounded-xl border bg-card p-8 text-center">
        <Package className="mx-auto size-12 text-primary/40" aria-hidden />
        <p className="font-semibold">ยังไม่มีคำสั่งซื้อ</p>
        <Link href="/" className={cn(buttonVariants({ size: "lg" }))}>
          เลือกซื้อสินค้า
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {orders.map((order) => {
        const expired = order.expired;
        const status = ORDER_STATUS[order.status];
        const remaining = order.total_satang - order.amount_due_satang;

        return (
          <li key={order.id} className="space-y-4 rounded-xl border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {order.shops && (
                  <Link href={`/shops/${order.shops.slug}`} className="font-semibold hover:underline">
                    {order.shops.name}
                  </Link>
                )}
                <p className="text-sm text-muted-foreground">
                  สั่งเมื่อ {formatThaiDate(order.created_at, true)}
                </p>
                <p className="text-xs text-muted-foreground">
                  เลขที่ {order.id.slice(0, 8).toUpperCase()} ·{" "}
                  <Link href={`/account/complaints/new?order=${order.id}`} className="underline hover:text-foreground">
                    แจ้งปัญหาคำสั่งซื้อนี้
                  </Link>
                </p>
              </div>
              <div className="text-right">
                <Badge variant={expired ? "outline" : status.variant}>
                  {expired ? "หมดเวลาชำระ" : order.status === "pending" && order.slip_submitted_at ? "รอตรวจสลิป" : status.label}
                </Badge>
                {!expired && order.status === "pending" && order.slip_note && !order.slip_submitted_at ? (
                  <p className="mt-1 text-xs text-destructive">สลิปไม่ผ่าน: {order.slip_note}</p>
                ) : (
                  !expired && status.hint && <p className="mt-1 text-xs text-muted-foreground">{status.hint}</p>
                )}
              </div>
            </div>

            <ul className="divide-y border-y text-sm">
              {order.order_items.map((item) => {
                const reviewed = item.product_id ? myRatings.get(item.product_id) : undefined;
                return (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <span>
                      {item.products ? (
                        <Link href={`/products/${item.products.slug}`} className="hover:underline">
                          {item.product_name}
                        </Link>
                      ) : (
                        item.product_name
                      )}
                      {item.variant_name && <span className="text-secondary-foreground"> ({item.variant_name})</span>}
                      <span className="text-muted-foreground">
                        {item.is_deposit ? ` · มัดจำ (ราคาเต็ม ${formatPrice(item.unit_price_satang)})` : ` × ${item.quantity}`}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      {order.status === "completed" && item.products && (
                        <Link
                          href={`/products/${item.products.slug}#reviews`}
                          className={cn(
                            buttonVariants({ variant: reviewed ? "ghost" : "outline", size: "xs" }),
                          )}
                        >
                          <Star
                            aria-hidden
                            className={cn(reviewed && "fill-gold-strong text-gold-strong")}
                          />
                          {reviewed ? `${reviewed}.0 · แก้ไขรีวิว` : "เขียนรีวิว"}
                        </Link>
                      )}
                      <span className="shrink-0 tabular-nums">{formatPrice(item.charge_satang)}</span>
                    </span>
                  </li>
                );
              })}
              {order.shipping_satang > 0 && (
                <li className="flex justify-between gap-3 py-2.5 text-muted-foreground">
                  <span>ค่าจัดส่ง</span>
                  <span className="tabular-nums">{formatPrice(order.shipping_satang)}</span>
                </li>
              )}
              {order.discount_satang > 0 && (
                <li className="flex justify-between gap-3 py-2.5 font-medium text-primary">
                  <span>ส่วนลด {order.discount_code}</span>
                  <span className="tabular-nums">−{formatPrice(order.discount_satang)}</span>
                </li>
              )}
            </ul>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 text-sm">
                {order.visit_date && (
                  <p className="flex items-center gap-2">
                    <CalendarDays className="size-4 text-primary" aria-hidden />
                    นัดดูตัว {formatThaiDate(order.visit_date)}
                  </p>
                )}
                {order.tracking_number && (
                  <p className="flex items-center gap-2">
                    <Truck className="size-4 text-primary" aria-hidden />
                    เลขพัสดุ <span className="font-mono font-semibold">{order.tracking_number}</span>
                  </p>
                )}
                {remaining > 0 && order.status !== "cancelled" && order.status !== "refunded" && (
                  <p className="text-muted-foreground">ส่วนที่เหลือ {formatPrice(remaining)} ชำระวันรับน้อง</p>
                )}
              </div>
              <p className="text-right">
                <span className="block text-sm text-muted-foreground">
                  {order.status === "pending" ? "ยอดที่ต้องชำระ" : "ยอดที่ชำระ"}
                </span>
                <span className="font-heading text-2xl font-bold text-deep">{formatPrice(order.amount_due_satang)}</span>
              </p>
            </div>

            {order.status === "pending" && !expired && <PendingOrderActions checkoutId={order.checkout_id} slipSent={!!order.slip_submitted_at} />}
          </li>
        );
      })}
    </ul>
  );
}

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-4xl font-bold">คำสั่งซื้อของฉัน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลดคำสั่งซื้อ…</p>}>
        <OrderList />
      </Suspense>
    </div>
  );
}
