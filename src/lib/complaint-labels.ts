/** Complaint labels and types; safe to use in client components. */

export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";
export type Topic = keyof typeof TOPICS;

export const TOPICS = {
  not_received: "ไม่ได้รับสินค้า / ส่งช้า",
  wrong_item: "ได้รับสินค้าผิด",
  damaged: "สินค้าเสียหาย",
  pet_health: "สุขภาพสัตว์เลี้ยง",
  refund: "การคืนเงิน",
  shop_conduct: "พฤติกรรมของร้านค้า",
  website: "ปัญหาการใช้งานเว็บไซต์",
  other: "อื่น ๆ",
} as const;

export const STATUS_LABEL: Record<ComplaintStatus, string> = {
  open: "รอตรวจสอบ",
  in_progress: "กำลังดำเนินการ",
  resolved: "แก้ไขแล้ว",
  closed: "ปิดเรื่อง",
};

export type ComplaintRow = {
  id: string;
  user_id: string;
  order_id: string | null;
  shop_id: string | null;
  topic: Topic;
  subject: string;
  status: ComplaintStatus;
  created_at: string;
  updated_at: string;
  shops: { name: string } | null;
};

export type ComplaintMessage = {
  id: string;
  author_role: "customer" | "shop" | "admin";
  body: string;
  created_at: string;
};

/** Database errors, in Thai */
export function complaintError(message: string): string {
  if (message.includes("too many open complaints")) return "มีเรื่องที่ยังไม่ปิดอยู่ 5 เรื่องแล้ว รอให้ทีมงานตอบก่อนแจ้งเรื่องใหม่";
  if (message.includes("order not found")) return "ไม่พบคำสั่งซื้อนี้ในบัญชีของคุณ";
  if (message.includes("details length")) return "กรุณาเล่ารายละเอียดอย่างน้อย 10 ตัวอักษร";
  if (message.includes("complaint closed")) return "เรื่องนี้ปิดแล้ว ตอบเพิ่มไม่ได้ แจ้งเรื่องใหม่ได้ที่หน้าแจ้งปัญหา";
  if (message.includes("too many messages")) return "ข้อความในเรื่องนี้ครบจำนวนแล้ว";
  if (message.includes("admin only")) return "เฉพาะผู้ดูแลเท่านั้น";
  if (message.includes("not signed in")) return "กรุณาเข้าสู่ระบบก่อน";
  return "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง";
}

export const shortId = (id: string) => id.slice(0, 8).toUpperCase();
