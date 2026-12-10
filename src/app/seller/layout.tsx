import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Store } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { AgreementBanner } from "@/components/seller/agreement-banner";
import { getCurrentUser } from "@/lib/auth";
import { SELLER_AGREEMENT_VERSION } from "@/lib/legal";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: { default: "ร้านของฉัน", template: "%s | ร้านของฉัน" } };

const BANNERS = {
  pending: {
    className: "border-gold-strong bg-gold text-gold-foreground",
    title: "ร้านกำลังรอแอดมินตรวจสอบ",
    body: "เพิ่มสินค้าไว้ก่อนได้ สินค้าจะขึ้นหน้าร้านเมื่อร้านได้รับอนุมัติ",
  },
  rejected: {
    className: "border-destructive/40 bg-destructive/5",
    title: "ใบสมัครเปิดร้านไม่ผ่าน",
    body: "แก้ไขข้อมูลตามเหตุผลด้านล่าง แล้วกดส่งตรวจอีกครั้งที่หน้าตั้งค่าร้าน",
  },
  suspended: {
    className: "border-destructive/40 bg-destructive/5",
    title: "ร้านถูกระงับชั่วคราว",
    body: "สินค้าไม่แสดงในหน้าร้านระหว่างนี้ ติดต่อแอดมินแพลตฟอร์ม",
  },
} as const;

// Sign-in is enforced by proxy.ts; this needs a shop of your own.
async function SellerGate({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const shop = user?.shop;

  if (!shop) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-xl border bg-card p-8 text-center">
        <Store className="mx-auto size-10 text-primary/50" aria-hidden />
        <h1 className="text-2xl font-bold">คุณยังไม่มีร้าน</h1>
        <p className="text-muted-foreground">สมัครเปิดร้านเพื่อเริ่มขายบนแพลตฟอร์ม</p>
        <Link href="/sell" className={cn(buttonVariants({ size: "lg" }))}>
          สมัครเปิดร้าน
        </Link>
      </div>
    );
  }

  const banner = shop.status === "approved" ? null : BANNERS[shop.status];

  return (
    <>
      <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-card px-5 py-3 text-sm font-medium">
        <span className="font-heading text-base font-bold text-deep">{shop.name}</span>
        <Link href="/seller/reports" className="text-secondary-foreground hover:text-foreground">ภาพรวม</Link>
        <Link href="/seller/orders" className="text-secondary-foreground hover:text-foreground">คำสั่งซื้อ</Link>
        <Link href="/seller/products" className="text-secondary-foreground hover:text-foreground">สินค้า</Link>
        <Link href="/seller/discounts" className="text-secondary-foreground hover:text-foreground">โค้ดส่วนลด</Link>
        <Link href="/seller/complaints" className="text-secondary-foreground hover:text-foreground">เรื่องร้องเรียน</Link>
        <Link href="/seller/settings" className="text-secondary-foreground hover:text-foreground">ตั้งค่าร้าน</Link>
        {shop.status === "approved" && (
          <Link href={`/shops/${shop.slug}`} className="ml-auto text-secondary-foreground hover:text-foreground">
            ดูหน้าร้าน →
          </Link>
        )}
      </nav>
      {/* undefined: the agreement SQL hasn't been run yet */}
      {shop.agreement_version !== undefined && shop.agreement_version !== SELLER_AGREEMENT_VERSION && (
        <AgreementBanner firstTime={shop.agreement_version === null} />
      )}
      {banner && (
        <div role="status" className={cn("rounded-xl border p-4 text-sm", banner.className)}>
          <p className="font-semibold">{banner.title}</p>
          <p>{banner.body}</p>
          {shop.review_note && shop.status !== "pending" && <p className="mt-1">เหตุผล: {shop.review_note}</p>}
        </div>
      )}
      {children}
    </>
  );
}

export default function SellerLayout({ children }: LayoutProps<"/seller">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลดร้าน…</p>}>
        <SellerGate>{children}</SellerGate>
      </Suspense>
    </div>
  );
}
