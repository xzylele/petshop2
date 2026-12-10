import { formatPrice } from "@/lib/format";

export type DiscountCode = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  /** percent: 1-90; fixed: satang */
  value: number;
  min_subtotal_satang: number;
  max_discount_satang: number | null;
  usage_limit: number | null;
  used_count: number;
  once_per_customer: boolean;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
};

export const CODE_PATTERN = /^[A-Z0-9]{3,20}$/;

/** "ลด 10% (สูงสุด ฿150)" or "ลด ฿50" */
export function describeDiscount(d: Pick<DiscountCode, "kind" | "value" | "max_discount_satang">) {
  if (d.kind === "fixed") return `ลด ${formatPrice(d.value)}`;
  return `ลด ${d.value}%${d.max_discount_satang ? ` (สูงสุด ${formatPrice(d.max_discount_satang)})` : ""}`;
}

export type DiscountState = "active" | "paused" | "scheduled" | "expired" | "used_up";

export function discountState(d: DiscountCode, now: number): DiscountState {
  if (!d.is_active) return "paused";
  if (d.ends_at && Date.parse(d.ends_at) <= now) return "expired";
  if (d.usage_limit != null && d.used_count >= d.usage_limit) return "used_up";
  if (d.starts_at && Date.parse(d.starts_at) > now) return "scheduled";
  return "active";
}

export const STATE_LABEL: Record<DiscountState, string> = {
  active: "ใช้งานอยู่",
  paused: "ปิดไว้",
  scheduled: "ยังไม่เริ่ม",
  expired: "หมดอายุ",
  used_up: "ใช้ครบแล้ว",
};

/** Database errors about a code (they start with "discount:"), in Thai. Null if not about a code. */
export function discountError(message: string): string | null {
  if (!message.startsWith("discount:")) return null;
  if (message.includes("not started")) return "โค้ดนี้ยังไม่เริ่มใช้";
  if (message.includes("expired")) return "โค้ดนี้หมดอายุแล้ว";
  if (message.includes("used up")) return "โค้ดนี้ถูกใช้ครบจำนวนแล้ว";
  if (message.includes("already used")) return "คุณใช้โค้ดนี้ไปแล้ว";
  if (message.includes("supplies only")) return "โค้ดนี้ใช้ลดได้เฉพาะอาหารและอุปกรณ์ของร้านนั้น";
  const min = message.match(/minimum (\d+)/);
  if (min) return `ต้องซื้ออาหารและอุปกรณ์จากร้านนี้ขั้นต่ำ ${formatPrice(Number(min[1]))}`;
  return "ไม่พบโค้ดนี้ หรือใช้กับร้านในตะกร้าไม่ได้";
}
