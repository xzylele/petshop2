"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { acceptSellerAgreement } from "@/app/seller/actions";
import { Button } from "@/components/ui/button";

/** Asks a shop to accept the current seller agreement (first time, or after it changes). */
export function AgreementBanner({ firstTime }: { firstTime: boolean }) {
  const [agreed, setAgreed] = useState(false);
  const [pending, startTransition] = useTransition();

  const accept = () =>
    startTransition(async () => {
      const result = await acceptSellerAgreement();
      if (result.ok) toast.success("บันทึกการยอมรับข้อตกลงแล้ว");
      else toast.error(result.error);
    });

  return (
    <section aria-labelledby="agreement-title" className="space-y-3 rounded-xl border border-gold-strong bg-gold p-4 text-sm text-gold-foreground">
      <div>
        <h2 id="agreement-title" className="font-semibold">
          {firstTime ? "กรุณายอมรับข้อตกลงร้านค้า" : "ข้อตกลงร้านค้ามีฉบับใหม่"}
        </h2>
        <p>
          {firstTime
            ? "ร้านที่เปิดก่อนมีข้อตกลงต้องกดยอมรับหนึ่งครั้ง"
            : "อ่านฉบับใหม่แล้วกดยอมรับ"}{" "}
          ข้อตกลงนี้กำหนดเรื่องการดูแลสัตว์ ข้อมูลลูกค้า และการรับเงินผ่านแพลตฟอร์ม
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="size-4 accent-primary" />
          <span>
            ฉันอ่านและยอมรับ{" "}
            <Link href="/seller-agreement" target="_blank" className="font-medium underline">
              ข้อตกลงร้านค้า
            </Link>
          </span>
        </label>
        <Button size="sm" onClick={accept} disabled={!agreed || pending}>
          {pending ? "กำลังบันทึก…" : "ยอมรับ"}
        </Button>
      </div>
    </section>
  );
}
