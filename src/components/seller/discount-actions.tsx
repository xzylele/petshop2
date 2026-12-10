"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteDiscount, setDiscountActive } from "@/app/seller/discounts/actions";
import { Button } from "@/components/ui/button";

export function DiscountActions({ id, code, active }: { id: string; code: string; active: boolean }) {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error ?? "ไม่สำเร็จ");
      else toast.success(success);
    });

  return (
    <div className="flex justify-end gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => setDiscountActive(id, !active), active ? `ปิดโค้ด ${code} แล้ว` : `เปิดโค้ด ${code} แล้ว`)}
      >
        {active ? "ปิดใช้" : "เปิดใช้"}
      </Button>
      <Button
        size="sm"
        variant="outline"
        aria-label={`ลบโค้ด ${code}`}
        disabled={pending}
        onClick={() => {
          if (confirm(`ลบโค้ด ${code}? คำสั่งซื้อที่ใช้ไปแล้วยังเก็บส่วนลดไว้เหมือนเดิม`)) run(() => deleteDiscount(id), `ลบโค้ด ${code} แล้ว`);
        }}
      >
        <Trash2 aria-hidden />
      </Button>
    </div>
  );
}
