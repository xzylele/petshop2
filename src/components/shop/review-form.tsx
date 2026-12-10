"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteReview, saveReview } from "@/app/products/[slug]/actions";
import { StarRating } from "@/components/shop/star-rating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { RATING_LABELS } from "@/lib/validations/review";

type ExistingReview = {
  id: string;
  rating: number;
  body: string | null;
  created_at: string;
};

export function ReviewForm({
  productId,
  initialReview,
  canEdit,
}: {
  productId: string;
  initialReview: ExistingReview | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(initialReview === null);
  const [rating, setRating] = useState<number>(initialReview?.rating ?? 5);
  const [hovered, setHovered] = useState<number | null>(null);
  const [body, setBody] = useState(initialReview?.body ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const activeStar = (hovered ?? rating) as 1 | 2 | 3 | 4 | 5;

  if (initialReview && !editing) {
    return (
      <div className="space-y-3 rounded-xl border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold">รีวิวของคุณ</h3>
            <Badge variant="secondary">บันทึกแล้ว</Badge>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setRating(initialReview.rating);
                  setBody(initialReview.body ?? "");
                  setConfirmDelete(false);
                  setEditing(true);
                }}
              >
                <Pencil aria-hidden />
                แก้ไข
              </Button>
            )}
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await deleteReview(initialReview.id, productId);
                      if (!res.ok) {
                        toast.error(res.error);
                        return;
                      }
                      toast.success("ลบรีวิวแล้ว");
                      setConfirmDelete(false);
                      setRating(5);
                      setBody("");
                      setEditing(true);
                      router.refresh();
                    });
                  }}
                >
                  ยืนยันลบ
                </Button>
                <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setConfirmDelete(false)}>
                  ยกเลิก
                </Button>
              </div>
            ) : (
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden />
                ลบ
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StarRating rating={initialReview.rating} size="md" />
          <span className="text-sm font-medium text-secondary-foreground">
            {RATING_LABELS[initialReview.rating as 1 | 2 | 3 | 4 | 5]}
          </span>
        </div>
        {initialReview.body ? (
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{initialReview.body}</p>
        ) : (
          <p className="text-sm text-muted-foreground">ไม่ได้ระบุความคิดเห็นเพิ่มเติม</p>
        )}
      </div>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveReview({ productId, rating, body });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(initialReview ? "อัปเดตรีวิวแล้ว" : "ขอบคุณสำหรับรีวิวครับ");
      setEditing(false);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-bold">{initialReview ? "แก้ไขรีวิวของคุณ" : "เขียนรีวิวสินค้า"}</h3>
        <Badge variant="secondary">สั่งซื้อแล้ว</Badge>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">ให้คะแนนความพึงพอใจ</legend>
        <div
          className="flex flex-wrap items-center gap-3"
          onMouseLeave={() => setHovered(null)}
        >
          <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="คะแนนดาว">
            {([1, 2, 3, 4, 5] as const).map((star) => {
              const filled = star <= activeStar;
              return (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} ดาว (${RATING_LABELS[star]})`}
                  onMouseEnter={() => setHovered(star)}
                  onClick={() => setRating(star)}
                  className="rounded-md p-1 transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Star
                    aria-hidden
                    className={cn(
                      "size-7 transition-colors",
                      filled
                        ? "fill-gold-strong text-gold-strong"
                        : "fill-transparent text-muted-foreground/35",
                    )}
                  />
                </button>
              );
            })}
          </div>
          <span className="text-sm font-medium text-secondary-foreground">
            {activeStar} ดาว · {RATING_LABELS[activeStar]}
          </span>
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="review-body">ความคิดเห็น (ไม่บังคับ)</Label>
          <span className="text-xs text-muted-foreground tabular-nums">{body.length} / 1,000</span>
        </div>
        <textarea
          id="review-body"
          rows={3}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="แชร์ประสบการณ์ เช่น สุขภาพน้อง ความร่าเริง คุณภาพสินค้า หรือการดูแลจากทางร้าน…"
          className="min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "กำลังบันทึก…" : initialReview ? "บันทึกการแก้ไข" : "ส่งรีวิว"}
        </Button>
        {initialReview && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
            ยกเลิก
          </Button>
        )}
      </div>
    </form>
  );
}
