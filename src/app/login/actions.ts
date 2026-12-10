"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, newPasswordSchema, passwordLoginSchema, signUpSchema } from "@/lib/validations/auth";
import { safePath } from "@/lib/safe-path";

export type LoginResult = { ok: true } | { ok: false; error: string };
export type SignUpResult = { ok: true; needsConfirm: boolean } | { ok: false; error: string };


async function callbackUrl(next: string) {
  const origin = (await headers()).get("origin") ?? "";
  return `${origin}/auth/callback?next=${encodeURIComponent(safePath(next))}`;
}

/** Supabase messages in English → what the shopper should do, in Thai. */
function authError(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "อีเมลหรือรหัสผ่านไม่ถูกต้อง ถ้ายังไม่เคยตั้งรหัสผ่าน กด \"ลืมรหัสผ่าน\"";
    case "email_not_confirmed":
      return "ยังไม่ได้ยืนยันอีเมล เช็กกล่องจดหมายแล้วกดลิงก์ยืนยันก่อน";
    case "user_already_exists":
    case "email_exists":
      return "อีเมลนี้มีบัญชีแล้ว เข้าสู่ระบบ หรือกด \"ลืมรหัสผ่าน\"";
    case "weak_password":
      return "รหัสผ่านง่ายเกินไป ลองตั้งให้ยาวขึ้นหรือผสมตัวเลข";
    case "same_password":
      return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "ส่งคำขอถี่เกินไป รอสักครู่แล้วลองใหม่";
    case "signup_disabled":
      return "ร้านปิดรับสมัครสมาชิกชั่วคราว";
    default:
      return "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
  }
}

export async function signInWithPassword(input: unknown, next = "/"): Promise<LoginResult> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const parsed = passwordLoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: authError(error) };
  redirect(safePath(next));
}

export async function signUp(input: unknown, next = "/"): Promise<SignUpResult> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: await callbackUrl(next) },
  });
  if (error) return { ok: false, error: authError(error) };
  // With email confirmation on, an existing address comes back as a user with no identities
  if (data.user && !data.user.identities?.length) return { ok: false, error: authError({ code: "user_already_exists", message: "" }) };
  // Confirmation off: signed in already
  if (data.session) redirect(safePath(next));
  return { ok: true, needsConfirm: true };
}

/** Sends a magic-link email. The link lands on /auth/callback. */
export async function sendMagicLink(input: unknown, next = "/"): Promise<LoginResult> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: await callbackUrl(next) },
  });
  if (error) return { ok: false, error: authError(error) };
  return { ok: true };
}

/** Email with a link that signs in and opens the set-password page. Also for accounts that never had one. */
export async function sendPasswordReset(input: unknown): Promise<LoginResult> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: await callbackUrl("/account/password"),
  });
  if (error) return { ok: false, error: authError(error) };
  return { ok: true };
}

/** For the signed-in user (reached via the reset link, or from the account menu). */
export async function updatePassword(input: unknown): Promise<LoginResult> {
  if (!isSupabaseConfigured) return { ok: false, error: "ยังไม่ได้ตั้งค่า Supabase" };
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: authError(error) };
  return { ok: true };
}
