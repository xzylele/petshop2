import { z } from "zod";
import { CODE_PATTERN } from "@/lib/discounts";

const date = z.union([z.iso.date(), z.literal("")]).optional();

/** Shop's form. Amounts are in baht; percent is a whole number. */
export const discountSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((s) => s.toUpperCase())
      .pipe(z.string().regex(CODE_PATTERN, "ใช้ A-Z และ 0-9 ยาว 3-20 ตัว เช่น SAVE10")),
    kind: z.enum(["percent", "fixed"]),
    value: z.number({ error: "กรอกตัวเลข" }).positive("ต้องมากกว่า 0"),
    min: z.number().min(0, "ต้องไม่ติดลบ").max(1_000_000).optional(),
    max: z.number().positive("ต้องมากกว่า 0").max(1_000_000).optional(),
    limit: z.int("กรอกจำนวนเต็ม").min(1, "อย่างน้อย 1").max(1_000_000).optional(),
    once: z.boolean(),
    starts: date,
    ends: date,
  })
  .superRefine((d, ctx) => {
    if (d.kind === "percent" && (!Number.isInteger(d.value) || d.value > 90)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "เปอร์เซ็นต์เป็นจำนวนเต็ม 1-90" });
    }
    if (d.kind === "fixed" && d.value > 1_000_000) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "มากเกินไป" });
    }
    if (d.starts && d.ends && d.ends < d.starts) {
      ctx.addIssue({ code: "custom", path: ["ends"], message: "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม" });
    }
  });

export type DiscountInput = z.input<typeof discountSchema>;

/** Code typed at checkout */
export const typedCode = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(z.string().regex(CODE_PATTERN, "ไม่พบโค้ดนี้"));
