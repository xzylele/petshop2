import { z } from "zod";

/** Baht amount typed in the form (up to 2 decimals). Stored as satang. */
const baht = z
  .number({ error: "กรอกเป็นตัวเลข" })
  .min(0, "ต้องไม่ติดลบ")
  .max(10_000_000, "มากเกินไป")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "ทศนิยมได้ 2 ตำแหน่ง");

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const petDetailsSchema = z.object({
  species: z.string().trim().min(1, "กรอกชนิดสัตว์").max(50),
  breed: optionalText(100),
  sex: z.enum(["male", "female", "unknown"]),
  birth_date: z.union([z.iso.date(), z.literal("")]).optional(),
  color: optionalText(50),
  vaccinated: z.boolean(),
  vaccine_notes: optionalText(500),
  microchip_id: optionalText(50),
  has_pedigree: z.boolean(),
  health_notes: optionalText(1000),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "ชื่อสินค้าสั้นเกินไป").max(200),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ใช้ a-z, 0-9 และขีด - เช่น shiba-inu-puppy")
      .max(120),
    kind: z.enum(["pet", "supply"]),
    category_id: z.union([z.guid("หมวดหมู่ไม่ถูกต้อง"), z.literal("")]),
    description: optionalText(5000),
    price: baht,
    compare_at: baht.optional(),
    deposit: baht.optional(),
    stock: z.int({ error: "กรอกจำนวนเต็ม" }).min(0, "ต้องไม่ติดลบ").max(100_000),
    is_active: z.boolean(),
    pet: petDetailsSchema.optional(),
  })
  .superRefine((p, ctx) => {
    if (p.compare_at !== undefined && p.compare_at <= p.price) {
      ctx.addIssue({ code: "custom", path: ["compare_at"], message: "ราคาก่อนลดต้องมากกว่าราคาขาย" });
    }
    if (p.kind === "pet") {
      if (!p.pet) ctx.addIssue({ code: "custom", path: ["pet", "species"], message: "กรอกข้อมูลสัตว์" });
      if (p.deposit !== undefined && p.deposit > p.price) {
        ctx.addIssue({ code: "custom", path: ["deposit"], message: "มัดจำต้องไม่เกินราคาขาย" });
      }
      if (p.stock > 1) ctx.addIssue({ code: "custom", path: ["stock"], message: "สัตว์เลี้ยง 1 รายการ = 1 ตัว (สต็อก 0 หรือ 1)" });
    }
  });

export type ProductInput = z.infer<typeof productSchema>;

export const toSatang = (bahtAmount: number) => Math.round(bahtAmount * 100);

/** One option of a supply, e.g. "1 kg" or "Salmon". Price and stock are its own. */
export const variantSchema = z.object({
  name: z.string().trim().min(1, "กรอกชื่อตัวเลือก").max(60, "ไม่เกิน 60 ตัวอักษร"),
  price: baht,
  stock: z.int({ error: "กรอกจำนวนเต็ม" }).min(0, "ต้องไม่ติดลบ").max(100_000),
});

export type VariantInput = z.infer<typeof variantSchema>;
