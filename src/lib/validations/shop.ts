import { z } from "zod";
import { thaiPhone } from "./checkout";

export const SHOP_STATUS = {
  pending: { label: "รอตรวจสอบ", variant: "gold" },
  approved: { label: "เปิดขายแล้ว", variant: "secondary" },
  rejected: { label: "ไม่ผ่าน", variant: "outline" },
  suspended: { label: "ระงับชั่วคราว", variant: "outline" },
} as const;

export const LICENSE_STATUS = {
  none: { label: "ยังไม่ได้ส่ง", variant: "outline" },
  pending: { label: "รอตรวจใบอนุญาต", variant: "gold" },
  approved: { label: "ขายสัตว์ได้", variant: "secondary" },
  rejected: { label: "ใบอนุญาตไม่ผ่าน", variant: "outline" },
} as const;

/** A full shops row, as my_shop() / managed_shops() return it */
export type ShopRecord = {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  province: string | null;
  shipping_fee_satang: number;
  status: keyof typeof SHOP_STATUS;
  review_note: string | null;
  pet_license_status: keyof typeof LICENSE_STATUS;
  pet_license_number: string | null;
  pet_license_path: string | null;
  pet_license_note: string | null;
  agreement_version: string | null;
  agreement_accepted_at: string | null;
  created_at: string;
  updated_at: string;
};

export const shopSchema = z.object({
  name: z.string().trim().min(2, "ชื่อร้านสั้นเกินไป").max(100),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ใช้ a-z, 0-9 และขีด - เช่น happy-paws")
    .max(60, "ยาวเกินไป"),
  phone: thaiPhone,
  province: z.string().trim().min(2, "กรอกจังหวัด").max(100),
  description: z.string().trim().max(2000).optional(),
  /** Baht; stored as satang */
  shipping_fee: z.number({ error: "กรอกเป็นตัวเลข" }).min(0, "ต้องไม่ติดลบ").max(10_000, "มากเกินไป"),
});
export type ShopInput = z.infer<typeof shopSchema>;

/** Applying also needs the seller agreement ticked. */
export const shopApplySchema = shopSchema.extend({
  agree: z.literal(true, { error: "กรุณาอ่านและยอมรับข้อตกลงร้านค้า" }),
});

export const payoutSchema = z.object({
  bank_name: z.string().trim().min(2, "เลือกธนาคาร").max(100),
  account_name: z.string().trim().min(2, "กรอกชื่อบัญชี").max(150),
  account_number: z
    .string()
    .transform((s) => s.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^\d{10,15}$/, "เลขบัญชี 10–15 หลัก")),
});
export type PayoutInput = z.infer<typeof payoutSchema>;

export const THAI_BANKS = [
  "กสิกรไทย",
  "ไทยพาณิชย์",
  "กรุงเทพ",
  "กรุงไทย",
  "กรุงศรีอยุธยา",
  "ทหารไทยธนชาต (ttb)",
  "ออมสิน",
  "ธ.ก.ส.",
  "ยูโอบี",
  "ซีไอเอ็มบี ไทย",
  "แลนด์ แอนด์ เฮ้าส์",
  "เกียรตินาคินภัทร",
];
