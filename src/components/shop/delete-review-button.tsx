"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteReview } from "@/app/products/[slug]/actions";
import { Button } from "@/components/ui/button";

export function DeleteReviewButton({ reviewId, productId }: { reviewId: string; productId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={() => setConfirming(true)}
        title="ลบรีวิวนี้ (แอดมิน)"
      >
        <Trash2 aria-hidden />
        ลบ
      </Button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      <Button
        type="button"
        variant="destructive"
        size="xs"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const res = await deleteReview(reviewId, productId);
            if (!res.ok) {
              toast.error(res.error);
              return;
            }
            toast.success("ลบรีวิวแล้ว");
            setConfirming(false);
            router.refresh();
          });
        }}
      >
        ยืนยันลบ
      </Button>
      <Button type="button" variant="ghost" size="xs" disabled={pending} onClick={() => setConfirming(false)}>
        ยกเลิก
      </Button>
    </span>
  );
}
