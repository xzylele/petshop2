import { z } from "zod";
import { addressSchema, thaiPhone, type AddressInput } from "./checkout";

export const MAX_ADDRESSES = 10;

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "กรอกชื่ออย่างน้อย 2 ตัวอักษร").max(100, "ชื่อยาวเกินไป"),
  phone: z
    .string()
    .trim()
    .transform((s) => (s === "" ? "" : s.replace(/[\s-]/g, "")))
    .pipe(z.union([z.literal(""), thaiPhone])),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export const savedAddressSchema = addressSchema.extend({
  is_default: z.boolean(),
});

export type SavedAddressInput = z.infer<typeof savedAddressSchema>;

export type SavedAddress = AddressInput & {
  id: string;
  is_default: boolean;
  created_at: string;
};
