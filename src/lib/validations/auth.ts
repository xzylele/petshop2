import { z } from "zod";

const email = z.email("อีเมลไม่ถูกต้อง");
const password = z.string().min(8, "รหัสผ่านอย่างน้อย 8 ตัว").max(72, "รหัสผ่านยาวเกินไป");

export const loginSchema = z.object({ email });
export type LoginInput = z.infer<typeof loginSchema>;

export const passwordLoginSchema = z.object({ email, password: z.string().min(1, "กรอกรหัสผ่าน") });
export type PasswordLoginInput = z.infer<typeof passwordLoginSchema>;

const matches = (v: { password: string; confirm: string }) => v.password === v.confirm;
const mismatch = { message: "รหัสผ่านไม่ตรงกัน", path: ["confirm"] };

export const signUpSchema = z.object({ email, password, confirm: z.string() }).refine(matches, mismatch);
export type SignUpInput = z.infer<typeof signUpSchema>;

export const newPasswordSchema = z.object({ password, confirm: z.string() }).refine(matches, mismatch);
export type NewPasswordInput = z.infer<typeof newPasswordSchema>;
