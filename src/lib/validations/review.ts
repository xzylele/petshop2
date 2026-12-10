import { z } from "zod";

export const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "ไม่ประทับใจ",
  2: "พอใช้",
  3: "ปานกลาง",
  4: "ดี",
  5: "ประทับใจมาก",
};

export const reviewSchema = z.object({
  productId: z.guid("รหัสสินค้าไม่ถูกต้อง"),
  rating: z
    .int({ error: "กรุณาเลือกคะแนนดาว" })
    .min(1, "กรุณาเลือกคะแนน 1–5 ดาว")
    .max(5, "คะแนนสูงสุด 5 ดาว"),
  body: z.string().trim().max(1000, "ข้อความรีวิวต้องไม่เกิน 1,000 ตัวอักษร").optional(),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
