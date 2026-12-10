import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "ดูแลแพลตฟอร์ม", template: "%s | ดูแลแพลตฟอร์ม" } };

// Sign-in is enforced by proxy.ts; this checks the admin role.
async function AdminGate({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-xl border bg-card p-8 text-center">
        <ShieldAlert className="mx-auto size-10 text-muted-foreground" aria-hidden />
        <h1 className="text-2xl font-bold">ไม่มีสิทธิ์เข้าหน้านี้</h1>
        <p className="text-muted-foreground">หน้านี้สำหรับผู้ดูแลร้านเท่านั้น</p>
      </div>
    );
  }
  return children;
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-4 rounded-xl border bg-card px-5 py-3 text-sm font-medium">
        <span className="font-heading text-base font-bold text-deep">ดูแลแพลตฟอร์ม</span>
        <Link href="/admin/reports" className="text-secondary-foreground hover:text-foreground">
          ภาพรวม
        </Link>
        <Link href="/admin/payments" className="text-secondary-foreground hover:text-foreground">
          ตรวจสลิป
        </Link>
        <Link href="/admin/products" className="text-secondary-foreground hover:text-foreground">
          สินค้า
        </Link>
        <Link href="/admin/shops" className="text-secondary-foreground hover:text-foreground">
          ร้านค้า
        </Link>
        <Link href="/admin/orders" className="text-secondary-foreground hover:text-foreground">
          คำสั่งซื้อ
        </Link>
        <Link href="/admin/payouts" className="text-secondary-foreground hover:text-foreground">
          โอนเงินให้ร้าน
        </Link>
        <Link href="/admin/complaints" className="text-secondary-foreground hover:text-foreground">
          เรื่องร้องเรียน
        </Link>
        <Link href="/admin/settings" className="text-secondary-foreground hover:text-foreground">
          ตั้งค่า
        </Link>
      </nav>
      <Suspense fallback={<p className="text-muted-foreground">กำลังตรวจสิทธิ์…</p>}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}
