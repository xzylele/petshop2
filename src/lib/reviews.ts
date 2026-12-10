import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient, createPublicClient } from "@/lib/supabase/server";

export type ProductReview = {
  id: string;
  author_name: string;
  rating: number;
  body: string | null;
  created_at: string;
  updated_at: string;
};

export type StarValue = 1 | 2 | 3 | 4 | 5;

export type ReviewSummary = {
  average: number;
  count: number;
  counts: Record<StarValue, number>;
};

export function summarizeReviews(reviews: { rating: number }[]): ReviewSummary {
  const counts: Record<StarValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const r of reviews) {
    const star = Math.min(5, Math.max(1, Math.round(r.rating))) as StarValue;
    counts[star] += 1;
    sum += star;
  }
  const count = reviews.length;
  return {
    average: count > 0 ? Math.round((sum / count) * 10) / 10 : 0,
    count,
    counts,
  };
}

const RPC_MISSING = new Set(["PGRST202", "42883"]);
const TABLE_MISSING = new Set(["PGRST205", "42P01"]);

/** Cached public reviews for a product. Falls back cleanly if the new RPC migration hasn't run yet. */
export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  "use cache";
  cacheTag("products", `reviews:${productId}`);

  if (!isSupabaseConfigured) {
    cacheLife("seconds");
    return [];
  }

  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("product_reviews", { p_product_id: productId });

  if (!error && Array.isArray(data)) {
    cacheLife("minutes");
    return data as ProductReview[];
  }

  if (error && RPC_MISSING.has(error.code)) {
    const fallback = await supabase
      .from("reviews")
      .select("id, rating, body, created_at")
      .eq("product_id", productId)
      .order("created_at", { ascending: false })
      .limit(100)
      .overrideTypes<{ id: string; rating: number; body: string | null; created_at: string }[], { merge: false }>();

    if (fallback.error) {
      cacheLife("seconds");
      return [];
    }
    cacheLife("minutes");
    return fallback.data.map((r) => ({
      ...r,
      author_name: "ลูกค้า",
      updated_at: r.created_at,
    }));
  }

  if (error && TABLE_MISSING.has(error.code)) {
    cacheLife("seconds");
    return [];
  }

  if (error) throw new Error(error.message);
  cacheLife("minutes");
  return [];
}

export type ViewerReviewState =
  | { status: "guest" }
  | {
      status: "signed_in";
      isAdmin: boolean;
      canReview: boolean;
      hasActiveOrder: boolean;
      myReview: { id: string; rating: number; body: string | null; created_at: string } | null;
    };

/** Per-request viewer eligibility & existing review. Render inside <Suspense>. */
export async function getViewerReviewState(productId: string): Promise<ViewerReviewState> {
  const user = await getCurrentUser();
  if (!user) return { status: "guest" };

  const supabase = await createClient();
  const [{ data: myReview }, { data: purchased }] = await Promise.all([
    supabase
      .from("reviews")
      .select("id, rating, body, created_at")
      .eq("product_id", productId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; rating: number; body: string | null; created_at: string }>(),
    supabase
      .from("order_items")
      .select("orders!inner(status, user_id)")
      .eq("product_id", productId)
      .eq("orders.user_id", user.id)
      .overrideTypes<{ orders: { status: string; user_id: string } }[], { merge: false }>(),
  ]);

  const statuses = (purchased ?? []).map((row) => row.orders.status);
  const canReview = statuses.includes("completed");
  const hasActiveOrder =
    !canReview && statuses.some((s) => s === "pending" || s === "paid" || s === "reserved" || s === "shipped");

  return {
    status: "signed_in",
    isAdmin: user.isAdmin,
    canReview,
    hasActiveOrder,
    myReview: myReview ?? null,
  };
}
