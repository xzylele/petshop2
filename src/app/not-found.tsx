import Link from "next/link";
import { PawPrint } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 rounded-xl border bg-card p-8 text-center">
      <PawPrint className="mx-auto size-12 text-primary/40" aria-hidden />
      <h1 className="text-3xl font-bold">ไม่พบหน้านี้</h1>
      <p className="text-muted-foreground">สินค้านี้อาจขายไปแล้ว หรือลิงก์ไม่ถูกต้อง</p>
      <Link href="/" className={cn(buttonVariants({ size: "lg" }))}>
        กลับไปหน้าร้าน
      </Link>
    </div>
  );
}
