import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NotificationList } from "@/components/notifications/notification-list";
import { StockAlertButton } from "@/components/notifications/stock-alert-button";
import type { Notification } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "การแจ้งเตือน" };

type Waiting = { product_id: string; created_at: string; products: { name: string; slug: string } | null };

async function Notifications() {
  const supabase = await createClient();
  const [{ data: items, error }, { data: waiting }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, kind, title, body, link, created_at, read_at")
      .order("created_at", { ascending: false })
      .limit(100)
      .overrideTypes<Notification[], { merge: false }>(),
    supabase
      .from("stock_alerts")
      .select("product_id, created_at, products(name, slug)")
      .order("created_at", { ascending: false })
      .overrideTypes<Waiting[], { merge: false }>(),
  ]);

  if (error) return <p className="text-destructive">ระบบแจ้งเตือนยังไม่พร้อม (ยังไม่ได้รัน SQL ล่าสุด)</p>;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <NotificationList items={items} />

      <section aria-labelledby="waiting-title" className="space-y-3">
        <h2 id="waiting-title" className="text-lg font-bold">รอของกลับมา</h2>
        {waiting?.length ? (
          <ul className="divide-y rounded-xl border bg-card">
            {waiting.map((w) => (
              <li key={w.product_id} className="flex items-center justify-between gap-3 p-3 text-sm">
                {w.products ? (
                  <Link href={`/products/${w.products.slug}`} className="font-medium hover:underline">
                    {w.products.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">สินค้าที่ไม่แสดงแล้ว</span>
                )}
                <StockAlertButton productId={w.product_id} waiting compact />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">ยังไม่ได้รอสินค้าชิ้นไหน</p>
        )}
      </section>
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">การแจ้งเตือน</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Notifications />
      </Suspense>
    </>
  );
}
