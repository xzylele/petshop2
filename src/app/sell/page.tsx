import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BadgeCheck, Banknote, Store } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { SellForm } from "./sell-form";

export const metadata: Metadata = { title: "เปิดร้านกับเรา" };

const STEPS = [
  { icon: Store, title: "สมัครเปิดร้าน", body: "กรอกข้อมูลร้าน แอดมินตรวจและอนุมัติภายใน 1–2 วันทำการ" },
  { icon: BadgeCheck, title: "ขายสัตว์เลี้ยงต้องมีใบอนุญาต", body: "อาหารและอุปกรณ์ขายได้ทันทีที่อนุมัติ ส่วนสัตว์เลี้ยงต้องส่งใบอนุญาตค้าสัตว์ให้ตรวจก่อน" },
  { icon: Banknote, title: "รับเงินเข้าบัญชีร้าน", body: "ลูกค้าจ่ายผ่านแพลตฟอร์ม เราโอนเงินให้ร้านหลังลูกค้าได้รับสินค้า ยังไม่มีค่าธรรมเนียม" },
];

// Sign-in is enforced by proxy.ts (/sell is a protected prefix)
async function Apply() {
  const user = await getCurrentUser();
  if (user?.shop) redirect("/seller");
  return <SellForm />;
}

export default function SellPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-2">
        <h1 className="text-4xl font-bold">เปิดร้านกับเรา</h1>
        <p className="text-muted-foreground">ขายสัตว์เลี้ยง อาหาร และอุปกรณ์ ให้ลูกค้าทั่วไทย</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="space-y-2 rounded-xl border bg-card p-5">
            <Icon className="size-6 text-primary" aria-hidden />
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <Apply />
      </Suspense>
    </div>
  );
}
