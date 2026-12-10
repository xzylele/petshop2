import Link from "next/link";
import { BellRing } from "lucide-react";
import { StockAlertButton } from "@/components/notifications/stock-alert-button";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** For a sold-out product: ask to be told when it's back. Reads the session: render inside <Suspense>. */
export async function StockAlert({ productId, slug }: { productId: string; slug: string }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/products/${slug}`)}`}
        className={cn(buttonVariants({ size: "lg", variant: "outline" }), "w-full md:w-auto")}
      >
        <BellRing aria-hidden />
        เข้าสู่ระบบเพื่อรับแจ้งเตือนเมื่อมีของ
      </Link>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("stock_alerts").select("product_id").eq("product_id", productId).maybeSingle();
  if (error) return null; // notifications SQL not run yet

  return <StockAlertButton productId={productId} waiting={Boolean(data)} />;
}
