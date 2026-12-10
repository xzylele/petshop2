export type OrderStatus =
  | "pending"
  | "paid"
  | "reserved"
  | "shipped"
  | "completed"
  | "cancelled"
  | "refunded";

type BadgeVariant = "secondary" | "gold" | "outline";

export const ORDER_STATUS: Record<OrderStatus, { label: string; hint: string; variant: BadgeVariant }> = {
  pending: { label: "รอชำระเงิน", hint: "ชำระให้เสร็จก่อนหมดเวลา ไม่งั้นสินค้าจะถูกปล่อยคืน", variant: "gold" },
  paid: { label: "ชำระแล้ว", hint: "ร้านกำลังเตรียมจัดส่ง", variant: "secondary" },
  reserved: { label: "จองแล้ว", hint: "ทางร้านจะโทรยืนยันวันนัดดูตัว", variant: "secondary" },
  shipped: { label: "จัดส่งแล้ว", hint: "ติดตามพัสดุได้ด้วยเลขด้านล่าง", variant: "secondary" },
  completed: { label: "สำเร็จ", hint: "ขอบคุณที่อุดหนุน", variant: "secondary" },
  cancelled: { label: "ยกเลิก", hint: "สินค้าถูกปล่อยคืนแล้ว", variant: "outline" },
  refunded: { label: "คืนเงินแล้ว", hint: "", variant: "outline" },
};

export function formatThaiDate(iso: string, withTime = false) {
  return new Date(iso).toLocaleString("th-TH", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Asia/Bangkok",
  });
}
