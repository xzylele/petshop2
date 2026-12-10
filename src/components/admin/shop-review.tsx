"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { reviewShop, type ShopReviewAction } from "@/app/admin/shops/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type Choice = { action: ShopReviewAction; label: string; variant?: "outline" | "destructive" };

/** Buttons for one review (the shop, or its pet license), with a reason box for the seller. */
export function ShopReview({ shopId, choices, noteLabel }: { shopId: string; choices: Choice[]; noteLabel: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const id = `note-${choices[0]?.action}`;

  if (!choices.length) return null;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={id}>{noteLabel}</Label>
        <textarea
          id={id}
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <Button
            key={c.action}
            variant={c.variant}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await reviewShop(shopId, c.action, note);
                if (!result.ok) return void toast.error(result.error);
                toast.success("บันทึกแล้ว");
                setNote("");
                router.refresh();
              })
            }
          >
            {c.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
