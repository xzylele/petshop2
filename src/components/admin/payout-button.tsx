"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { markPaidOut } from "@/app/admin/payouts/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format";

/** Transfer first in the bank app, then record it here with the bank's reference. */
export function PayoutButton({ orderIds, totalSatang, shopName }: { orderIds: string[]; totalSatang: number; shopName: string }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!confirm(`โอน ${formatPrice(totalSatang)} ให้ ${shopName} แล้วใช่ไหม? บันทึกแล้วแก้ไม่ได้`)) return;
        startTransition(async () => {
          const result = await markPaidOut(orderIds, reference);
          if (!result.ok) return void toast.error(result.error);
          toast.success(`บันทึกการโอน ${result.count} คำสั่งซื้อแล้ว`);
          setReference("");
          router.refresh();
        });
      }}
    >
      <Input
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder="เลขอ้างอิงการโอน"
        aria-label={`เลขอ้างอิงการโอนให้ ${shopName}`}
        maxLength={100}
        className="max-w-56"
        required
      />
      <Button type="submit" disabled={pending || reference.trim().length < 3}>
        {pending ? "กำลังบันทึก…" : "บันทึกว่าโอนแล้ว"}
      </Button>
    </form>
  );
}
