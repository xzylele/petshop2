import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OrderDetail } from "@/components/admin/order-detail";

export const metadata: Metadata = { title: "คำสั่งซื้อ" };

// Sellers ship and complete; cancel and refund stay with the platform
async function Detail({ params }: { params: PageProps<"/seller/orders/[id]">["params"] }) {
  const { id } = await params;
  return <OrderDetail id={id} isAdmin={false} productBasePath="/seller/products" />;
}

export default function SellerOrderPage(props: PageProps<"/seller/orders/[id]">) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <Link href="/seller/orders" className="hover:underline">คำสั่งซื้อ</Link> / รายละเอียด
      </p>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Detail params={props.params} />
      </Suspense>
    </>
  );
}
