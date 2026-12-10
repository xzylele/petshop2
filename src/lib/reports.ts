import { createClient } from "@/lib/supabase/server";

/**
 * Sales figures for a period, worked out from orders the caller can see
 * (RLS: admins see every shop, a seller only their own). Fine for a young
 * marketplace; move the sums into SQL when order counts grow large.
 */

export const RANGES = [7, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];
export const parseRange = (v: unknown): RangeDays =>
  RANGES.includes(Number(v) as RangeDays) ? (Number(v) as RangeDays) : 30;

/** Paid and later: money the platform has received and not given back. */
const SOLD = new Set(["paid", "reserved", "shipped", "completed"]);
const MAX_ORDERS = 5000;
const DAY = 86_400_000;
const TZ = "Asia/Bangkok";

type Row = {
  id: string;
  user_id: string;
  shop_id: string;
  status: string;
  created_at: string;
  total_satang: number;
  amount_due_satang: number;
  discount_satang: number | null;
  shops: { name: string } | null;
  order_items: { product_id: string | null; product_name: string; quantity: number; unit_price_satang: number }[];
};

export type DayPoint = { date: string; label: string; sales: number; orders: number };
export type Ranked = { key: string; name: string; sales: number; count: number };

export type Report = {
  days: RangeDays;
  /** Goods + shipping − discounts, for paid-and-later orders */
  sales: number;
  orders: number;
  averageOrder: number;
  customers: number;
  discounts: number;
  refunds: { count: number; amount: number };
  cancelled: number;
  awaitingPayment: number;
  previousSales: number;
  series: DayPoint[];
  topProducts: Ranked[];
  topShops: Ranked[];
  truncated: boolean;
};

/** YYYY-MM-DD of an instant, in Thai time */
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });

/**
 * shopId: only that shop's sales. Always pass it for a seller, because the
 * orders they can read also include their own purchases from other shops.
 */
export async function loadReport(days: RangeDays, now: number, shopId?: string): Promise<Report | null> {
  const supabase = await createClient();
  const from = now - days * DAY;
  // One extra period before, for the comparison
  let query = supabase
    .from("orders")
    .select(
      "id, user_id, shop_id, status, created_at, total_satang, amount_due_satang, discount_satang, shops(name), order_items(product_id, product_name, quantity, unit_price_satang)",
    )
    .gte("created_at", new Date(from - days * DAY).toISOString())
    .order("created_at", { ascending: false })
    .limit(MAX_ORDERS);
  if (shopId) query = query.eq("shop_id", shopId);
  const { data, error } = await query.overrideTypes<Row[], { merge: false }>();
  if (error) return null;

  const current = data.filter((o) => Date.parse(o.created_at) >= from);
  const sold = current.filter((o) => SOLD.has(o.status));
  const previousSales = data
    .filter((o) => Date.parse(o.created_at) < from && SOLD.has(o.status))
    .reduce((n, o) => n + o.total_satang, 0);

  const sales = sold.reduce((n, o) => n + o.total_satang, 0);
  const refunded = current.filter((o) => o.status === "refunded");

  // One bar per Thai calendar day, oldest first, empty days included
  const byDay = new Map<string, DayPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const t = now - i * DAY;
    const date = dayKey(t);
    byDay.set(date, {
      date,
      label: new Date(t).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: TZ }),
      sales: 0,
      orders: 0,
    });
  }
  for (const o of sold) {
    const p = byDay.get(dayKey(Date.parse(o.created_at)));
    if (p) {
      p.sales += o.total_satang;
      p.orders += 1;
    }
  }

  const products = new Map<string, Ranked>();
  const shops = new Map<string, Ranked>();
  for (const o of sold) {
    const s = shops.get(o.shop_id) ?? { key: o.shop_id, name: o.shops?.name ?? "ร้านค้า", sales: 0, count: 0 };
    s.sales += o.total_satang;
    s.count += 1;
    shops.set(o.shop_id, s);
    for (const i of o.order_items) {
      const key = i.product_id ?? i.product_name;
      const p = products.get(key) ?? { key, name: i.product_name, sales: 0, count: 0 };
      p.sales += i.unit_price_satang * i.quantity;
      p.count += i.quantity;
      products.set(key, p);
    }
  }
  const top = (m: Map<string, Ranked>) => [...m.values()].sort((a, b) => b.sales - a.sales).slice(0, 5);

  return {
    days,
    sales,
    orders: sold.length,
    averageOrder: sold.length ? Math.round(sales / sold.length) : 0,
    customers: new Set(sold.map((o) => o.user_id)).size,
    discounts: sold.reduce((n, o) => n + (o.discount_satang ?? 0), 0),
    refunds: { count: refunded.length, amount: refunded.reduce((n, o) => n + o.amount_due_satang, 0) },
    cancelled: current.filter((o) => o.status === "cancelled").length,
    awaitingPayment: current.filter((o) => o.status === "pending").length,
    previousSales,
    series: [...byDay.values()],
    topProducts: top(products),
    topShops: top(shops),
    truncated: data.length >= MAX_ORDERS,
  };
}
