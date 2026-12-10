import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function StarRating({
  rating,
  size = "sm",
  className,
}: {
  rating: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const rounded = Math.round(rating);
  const iconClass = size === "md" ? "size-5" : "size-3.5";

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
      aria-label={`คะแนน ${rating.toFixed(1)} จาก 5 ดาว`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden
          className={cn(
            iconClass,
            star <= rounded
              ? "fill-gold-strong text-gold-strong"
              : "fill-transparent text-muted-foreground/35",
          )}
        />
      ))}
    </span>
  );
}
