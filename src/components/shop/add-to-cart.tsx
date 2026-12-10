"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart, type CartItem } from "@/stores/cart";

export function AddToCart({
  item,
  label,
}: {
  item: Omit<CartItem, "quantity">;
  label: string;
}) {
  const add = useCart((s) => s.add);
  const soldOut = item.maxQuantity <= 0;

  return (
    <Button
      size="lg"
      className="w-full md:w-auto"
      disabled={soldOut}
      onClick={() => {
        add(item);
        toast.success(`เพิ่ม "${item.name}" ลงตะกร้าแล้ว`);
      }}
    >
      {soldOut ? "สินค้าหมด" : label}
    </Button>
  );
}
