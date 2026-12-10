import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderTable } from "@/components/admin/order-table";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "คำสั่งซื้อ" };

async function MyOrders({ searchParams }: { searchParams: PageProps<"/seller/orders">["searchParams"] }) {
  const [{ status }, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user?.shop) return null;
  // Filter by shop: an admin who also owns a shop would otherwise see every shop's orders
  return (
    <OrderTable
      status={typeof status === "string" ? status : undefined}
      shopId={user.shop.id}
      basePath="/seller/orders"
    />
  );
}

export default function SellerOrdersPage(props: PageProps<"/seller/orders">) {
  return (
    <>
      <h1 className="text-3xl font-bold">คำสั่งซื้อ</h1>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <MyOrders searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
