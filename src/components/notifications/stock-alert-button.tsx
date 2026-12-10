"use client";

import { useTransition } from "react";
import { BellRing, Check } from "lucide-react";
import { toast } from "sonner";
import { cancelStockAlert, subscribeStockAlert } from "@/app/account/notifications/actions";
import { Button } from "@/components/ui/button";

export function StockAlertButton({ productId, waiting, compact = false }: { productId: string; waiting: boolean; compact?: boolean }) {
  const [pending, startTransition] = useTransition();

  const toggle = () =>
    startTransition(async () => {
      const result = waiting ? await cancelStockAlert(productId) : await subscribeStockAlert(productId);
      if (!result.ok) toast.error(result.error);
      else toast.success(waiting ? "ยกเลิกการแจ้งเตือนแล้ว" : "เราจะแจ้งที่กระดิ่งด้านบนเมื่อมีของ");
    });

  if (waiting) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {!compact && (
          <p className="flex items-center gap-2 text-sm font-medium text-secondary-foreground">
            <Check className="size-4" aria-hidden />
            จะแจ้งเตือนเมื่อมีของ
          </p>
        )}
        <Button variant="outline" size={compact ? "sm" : "default"} disabled={pending} onClick={toggle}>
          {pending ? "กำลังยกเลิก…" : "ยกเลิกแจ้งเตือน"}
        </Button>
      </div>
    );
  }

  return (
    <Button size="lg" variant="outline" className="w-full md:w-auto" disabled={pending} onClick={toggle}>
      <BellRing aria-hidden />
      {pending ? "กำลังตั้งแจ้งเตือน…" : "แจ้งเตือนเมื่อมีของ"}
    </Button>
  );
}
