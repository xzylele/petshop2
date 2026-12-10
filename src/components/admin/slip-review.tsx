"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { confirmPayment, rejectSlip } from "@/app/admin/payments/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format";

/** Check the amount and time on the slip against the bank app before confirming. */
export function SlipReview({ checkoutId, totalSatang }: { checkoutId: string; totalSatang: number }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [pending, startTransition] = useTransition();

  const done = (message: string) => {
    toast.success(message);
    router.refresh();
  };

  if (rejecting) {
    return (
      <div className="space-y-2">
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="เหตุผล เช่น ยอดไม่ตรง, สลิปซ้ำ, ไม่พบเงินเข้า"
          aria-label="เหตุผลที่สลิปไม่ผ่าน"
          maxLength={500}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            disabled={pending || note.trim().length < 3}
            onClick={() =>
              startTransition(async () => {
                const result = await rejectSlip(checkoutId, note);
                if (!result.ok) return void toast.error(result.error);
                done("แจ้งลูกค้าให้ส่งสลิปใหม่แล้ว");
              })
            }
          >
            ส่งกลับให้ลูกค้าแก้
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => setRejecting(false)}>
            กลับ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Input
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder="เลขอ้างอิงในสลิป (ไม่บังคับ)"
        aria-label="เลขอ้างอิงในสลิป"
        maxLength={100}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={pending}
          onClick={() => {
            if (!confirm(`เช็กในแอปธนาคารแล้วว่าเงิน ${formatPrice(totalSatang)} เข้าบัญชีจริง?`)) return;
            startTransition(async () => {
              const result = await confirmPayment(checkoutId, reference);
              if (!result.ok) return void toast.error(result.error);
              done("ยืนยันรับเงินแล้ว ร้านเริ่มจัดการคำสั่งซื้อได้");
            });
          }}
        >
          {pending ? "กำลังบันทึก…" : "เงินเข้าแล้ว ยืนยัน"}
        </Button>
        <Button variant="outline" disabled={pending} onClick={() => setRejecting(true)}>
          สลิปไม่ถูกต้อง
        </Button>
      </div>
    </div>
  );
}
