"use client";

import { useState, useTransition } from "react";
import { TicketPercent, X } from "lucide-react";
import { previewDiscount } from "@/app/checkout/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CartItem } from "@/stores/cart";

export type AppliedDiscount = { code: string; perShop: { shopId: string; discountSatang: number }[] };

/**
 * Shop discount code. Lives inside the checkout <form>, so Enter applies the
 * code instead of placing the order.
 */
export function DiscountCodeField({
  items,
  applied,
  onChange,
}: {
  items: CartItem[];
  applied: AppliedDiscount | null;
  onChange: (d: AppliedDiscount | null) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const apply = () => {
    if (!code.trim()) return;
    startTransition(async () => {
      const result = await previewDiscount(
        code,
        items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
      );
      if (!result.ok) {
        setError(result.error);
        onChange(null);
      } else {
        setError(undefined);
        onChange({ code: result.code, perShop: result.perShop });
      }
    });
  };

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/40 bg-secondary/60 px-3 py-2 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <TicketPercent className="size-4 text-primary" aria-hidden />
          ใช้โค้ด <span className="font-mono font-semibold">{applied.code}</span>
        </span>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="เอาโค้ดออก" onClick={() => { onChange(null); setCode(""); }}>
          <X />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor="discount-code" className="text-sm font-medium">โค้ดส่วนลด</label>
      <div className="flex gap-2">
        <Input
          id="discount-code"
          value={code}
          maxLength={20}
          placeholder="เช่น SAVE10"
          autoCapitalize="characters"
          className="uppercase"
          aria-invalid={!!error}
          aria-describedby={error ? "discount-code-error" : undefined}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
        <Button type="button" variant="outline" disabled={pending || code.length < 3} onClick={apply}>
          {pending ? "กำลังตรวจ…" : "ใช้โค้ด"}
        </Button>
      </div>
      {error && <p id="discount-code-error" role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
