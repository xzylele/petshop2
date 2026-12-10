import { z } from "zod";

/** Accepts "081-234-5678" or "081 234 5678"; stored as digits only. */
export const thaiPhone = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^0\d{8,9}$/, "เบอร์โทรไม่ถูกต้อง เช่น 0812345678"));

export const addressSchema = z.object({
  recipient_name: z.string().trim().min(2, "กรอกชื่อผู้รับ").max(100),
  phone: thaiPhone,
  line1: z.string().trim().min(5, "กรอกบ้านเลขที่และถนน").max(200),
  subdistrict: z.string().trim().min(2, "กรอกแขวง/ตำบล").max(100),
  district: z.string().trim().min(2, "กรอกเขต/อำเภอ").max(100),
  province: z.string().trim().min(2, "กรอกจังหวัด").max(100),
  postal_code: z.string().trim().regex(/^\d{5}$/, "รหัสไปรษณีย์ 5 หลัก"),
});

export type AddressInput = z.infer<typeof addressSchema>;

/** What the browser sends. Prices are NOT included: the database decides them. */
export const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.guid("รหัสสินค้าไม่ถูกต้อง"),
        variantId: z.guid("ตัวเลือกสินค้าไม่ถูกต้อง").nullable().optional(),
        quantity: z.int().min(1).max(99),
      }),
    )
    .min(1, "ตะกร้าว่าง")
    .max(50),
  hasPet: z.boolean(),
  hasSupply: z.boolean(),
  visitDate: z.iso.date().optional(),
  /** Who the shop calls to confirm the visit. Required when a pet is in the order. */
  contactPhone: thaiPhone.optional(),
  address: addressSchema.optional(),
  saveAddress: z.boolean().optional(),
  /** Shop discount code typed at checkout; the database checks and applies it */
  discountCode: z.string().trim().max(20).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
