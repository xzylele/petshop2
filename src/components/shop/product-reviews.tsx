import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, MessageSquarePlus, Star } from "lucide-react";
import { DeleteReviewButton } from "@/components/shop/delete-review-button";
import { ReviewForm } from "@/components/shop/review-form";
import { StarRating } from "@/components/shop/star-rating";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { formatThaiDate } from "@/lib/orders";
import { getProductReviews, getViewerReviewState, summarizeReviews, type StarValue } from "@/lib/reviews";
import { cn } from "@/lib/utils";

async function ViewerReviewBox({ productId, slug }: { productId: string; slug: string }) {
  const state = await getViewerReviewState(productId);

  if (state.status === "guest") {
    return (
      <div className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-6">
        <div className="space-y-1.5">
          <h3 className="text-xl font-bold">เคยซื้อสินค้านี้ใช่ไหม?</h3>
          <p className="text-sm text-muted-foreground">
            เข้าสู่ระบบเพื่อเขียนรีวิวและให้คะแนน รีวิวสงวนไว้สำหรับลูกค้าที่สั่งซื้อและได้รับสินค้าแล้วเท่านั้น
          </p>
        </div>
        <div>
          <Link
            href={`/login?next=${encodeURIComponent(`/products/${slug}#reviews`)}`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            เข้าสู่ระบบเพื่อเขียนรีวิว
          </Link>
        </div>
      </div>
    );
  }

  if (state.myReview || state.canReview) {
    return <ReviewForm productId={productId} initialReview={state.myReview} canEdit={state.canReview} />;
  }

  if (state.hasActiveOrder) {
    return (
      <div className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-6">
        <div className="space-y-1.5">
          <h3 className="text-xl font-bold">คุณมีคำสั่งซื้อสินค้านี้แล้ว</h3>
          <p className="text-sm text-muted-foreground">
            สามารถกลับมาให้คะแนนและเขียนรีวิวได้ทันทีเมื่อคำสั่งซื้ออยู่ในสถานะสำเร็จ
          </p>
        </div>
        <div>
          <Link href="/account/orders" className={cn(buttonVariants({ variant: "outline" }))}>
            ดูสถานะคำสั่งซื้อ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-center gap-2 rounded-xl border bg-card p-6">
      <div className="flex items-center gap-2">
        <BadgeCheck className="size-5 text-primary" aria-hidden />
        <h3 className="text-lg font-bold">รีวิวจากผู้ซื้อจริงเท่านั้น</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        ทุกรีวิวมาจากลูกค้าที่สั่งซื้อและได้รับสินค้าจากร้านเรียบร้อยแล้ว เพื่อข้อมูลที่เชื่อถือได้
      </p>
    </div>
  );
}

async function AdminReviewActions({ reviewId, productId }: { reviewId: string; productId: string }) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return null;
  return <DeleteReviewButton reviewId={reviewId} productId={productId} />;
}

export async function ProductReviews({ productId, slug }: { productId: string; slug: string }) {
  const reviews = await getProductReviews(productId);
  const summary = summarizeReviews(reviews);

  return (
    <section id="reviews" className="mt-12 scroll-mt-24 space-y-6 border-t pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-3xl font-bold">รีวิวจากลูกค้า</h2>
        {summary.count > 0 && (
          <p className="text-sm text-muted-foreground">ทั้งหมด {summary.count} รีวิว</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-6">
          <div className="flex items-center gap-4">
            <p className="font-heading text-5xl font-bold text-deep tabular-nums">
              {summary.count > 0 ? summary.average.toFixed(1) : "—"}
            </p>
            <div className="space-y-1">
              <StarRating rating={summary.average} size="md" />
              <p className="text-sm text-muted-foreground">
                {summary.count > 0 ? `จาก ${summary.count} รีวิวผู้ซื้อจริง` : "ยังไม่มีคะแนนรีวิว"}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {([5, 4, 3, 2, 1] as StarValue[]).map((star) => {
              const count = summary.counts[star];
              const pct = summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2.5 text-xs">
                  <span className="inline-flex w-9 shrink-0 items-center gap-1 font-medium tabular-nums">
                    {star}
                    <Star className="size-3 fill-gold-strong text-gold-strong" aria-hidden />
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-full rounded-full bg-gold-strong transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-7 shrink-0 text-right text-muted-foreground tabular-nums">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <Suspense
          fallback={
            <div className="flex items-center rounded-xl border bg-card p-6 text-sm text-muted-foreground">
              กำลังตรวจสอบสิทธิ์การรีวิว…
            </div>
          }
        >
          <ViewerReviewBox productId={productId} slug={slug} />
        </Suspense>
      </div>

      {reviews.length === 0 ? (
        <div className="space-y-2 rounded-xl border bg-card p-10 text-center">
          <MessageSquarePlus className="mx-auto size-10 text-primary/40" aria-hidden />
          <p className="font-semibold">ยังไม่มีรีวิวสำหรับสินค้านี้</p>
          <p className="text-sm text-muted-foreground">
            เมื่อลูกค้าได้รับสินค้าแล้ว สามารถมาแบ่งปันความประทับใจได้ที่นี่
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {reviews.map((review) => {
            const edited =
              review.updated_at &&
              Math.abs(Date.parse(review.updated_at) - Date.parse(review.created_at)) > 5_000;
            const initial = review.author_name.trim().charAt(0).toUpperCase() || "ล";

            return (
              <li key={review.id} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary font-heading text-sm font-bold text-secondary-foreground"
                    >
                      {initial}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{review.author_name}</span>
                        <Badge variant="secondary">ซื้อแล้ว</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatThaiDate(review.created_at)}
                        {edited && " · แก้ไขแล้ว"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StarRating rating={review.rating} />
                    <Suspense fallback={null}>
                      <AdminReviewActions reviewId={review.id} productId={productId} />
                    </Suspense>
                  </div>
                </div>

                {review.body && (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                    {review.body}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
