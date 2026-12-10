"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateOrderStatus } from "@/app/admin/orders/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OrderStatus } from "@/lib/orders";

export function OrderActions({
  orderId,
  status,
  hasSupply,
  hasPet,
  tracking,
  isAdmin,
  paidOut = false,
}: {
  orderId: string;
  status: OrderStatus;
  hasSupply: boolean;
  hasPet: boolean;
  tracking: string | null;
  /** Sellers only ship and complete; the platform cancels and refunds */
  isAdmin: boolean;
  /** The shop was already paid for this order: no more refunds */
  paidOut?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [trackingInput, setTrackingInput] = useState(tracking ?? "");

  function run(next: OrderStatus, done: string, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    startTransition(async () => {
      const result = await updateOrderStatus(orderId, next, trackingInput);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(done);
      router.refresh();
    });
  }

  const canShip = (status === "paid" || status === "shipped") && hasSupply;
  const canComplete = status === "paid" || status === "reserved" || status === "shipped";
  const canRefund = isAdmin && !paidOut && (status === "paid" || status === "reserved" || status === "completed");

  if (status === "pending" && !isAdmin) {
    return <p className="text-sm text-muted-foreground">รอลูกค้าชำระเงิน ถ้าไม่ชำระภายใน 30 นาที ระบบจะยกเลิกให้เอง</p>;
  }

  if (!canShip && !canComplete && !canRefund && status !== "pending") {
    return <p className="text-sm text-muted-foreground">คำสั่งซื้อนี้ปิดแล้ว ไม่มีอะไรต้องทำ</p>;
  }

  return (
    <div className="space-y-5">
      {canShip && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run("shipped", status === "shipped" ? "แก้เลขพัสดุแล้ว" : "บันทึกการจัดส่งแล้ว");
          }}
        >
          <Label htmlFor="tracking">เลขพัสดุ</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="tracking"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="เช่น TH0123456789"
              maxLength={100}
              className="max-w-xs"
              required
            />
            <Button type="submit" disabled={pending || !trackingInput.trim()}>
              {status === "shipped" ? "แก้เลขพัสดุ" : "บันทึกว่าจัดส่งแล้ว"}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {canComplete && (
          <Button
            variant={canShip && status === "paid" ? "outline" : "default"}
            disabled={pending}
            onClick={() =>
              run(
                "completed",
                "ปิดคำสั่งซื้อแล้ว",
                status === "reserved" || (hasPet && status === "paid")
                  ? "ลูกค้ารับน้องและชำระส่วนที่เหลือครบแล้ว?"
                  : "ลูกค้าได้รับสินค้าแล้ว?",
              )
            }
          >
            {status === "reserved" || (hasPet && !hasSupply) ? "ลูกค้ารับน้องแล้ว (เสร็จสิ้น)" : "ลูกค้าได้รับแล้ว (เสร็จสิ้น)"}
          </Button>
        )}
        {canRefund && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              status === "completed"
                ? run(
                    "refunded",
                    "บันทึกการคืนเงินแล้ว ร้านจะไม่ได้รับยอดนี้",
                    "โอนเงินคืนลูกค้าผ่านแอปธนาคารแล้วใช่ไหม? ปุ่มนี้ไม่ได้โอนเงินคืนเอง จะแค่ปิดคำสั่งซื้อ ร้านจะไม่ได้รับยอดนี้ และสต็อกไม่เพิ่มคืนอัตโนมัติ (ของอยู่กับลูกค้าแล้ว)",
                  )
                : run(
                    "refunded",
                    "บันทึกการคืนเงินแล้ว สินค้ากลับเข้าสต็อก",
                    "โอนเงินคืนลูกค้าผ่านแอปธนาคารแล้วใช่ไหม? ปุ่มนี้ไม่ได้โอนเงินคืนเอง จะแค่ปิดคำสั่งซื้อและคืนสินค้าเข้าสต็อก",
                  )
            }
          >
            คืนเงินแล้ว (ยกเลิก)
          </Button>
        )}
        {status === "pending" && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => run("cancelled", "ยกเลิกแล้ว สินค้ากลับเข้าสต็อก", "ยกเลิกคำสั่งซื้อที่ยังไม่ชำระนี้? ลูกค้าจะจ่ายต่อไม่ได้")}
          >
            ยกเลิกคำสั่งซื้อ
          </Button>
        )}
      </div>
    </div>
  );
}
