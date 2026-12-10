"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { cancelPendingOrder } from "@/app/checkout/actions";
import { Button, buttonVariants } from "@/components/ui/button";

/** One payment covers every shop in a checkout, so cancelling cancels them all. */
export function PendingOrderActions({
  checkoutId,
  showPay = true,
  slipSent = false,
}: {
  orderId?: string;
  checkoutId: string;
  showPay?: boolean;
  slipSent?: boolean;
}) {
  const router = useRouter();
  const [cancelling, startCancel] = useTransition();

  return (
    <div className="flex flex-wrap gap-2">
      {showPay && (
        <Link href={`/checkout/pay?checkout=${checkoutId}`} className={buttonVariants()}>
          {slipSent ? "ดูสถานะการชำระ" : "ชำระเงิน / ส่งสลิป"}
        </Link>
      )}
      {!slipSent && (
        <Button
          variant="outline"
          disabled={cancelling}
          onClick={() => {
            if (!confirm("ยกเลิกคำสั่งซื้อนี้? ถ้าสั่งหลายร้านในครั้งเดียว จะยกเลิกทุกร้านที่จ่ายรวมกัน")) return;
            startCancel(async () => {
              await cancelPendingOrder(checkoutId);
              toast.success("ยกเลิกคำสั่งซื้อแล้ว");
              router.refresh();
            });
          }}
        >
          {cancelling ? "กำลังยกเลิก…" : "ยกเลิกคำสั่งซื้อ"}
        </Button>
      )}
    </div>
  );
}
