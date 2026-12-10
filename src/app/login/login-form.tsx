"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  loginSchema,
  passwordLoginSchema,
  signUpSchema,
  type LoginInput,
  type PasswordLoginInput,
  type SignUpInput,
} from "@/lib/validations/auth";
import { sendMagicLink, sendPasswordReset, signInWithPassword, signUp } from "./actions";

type Mode = "signin" | "signup" | "link" | "reset";

export function Field<T extends FieldValues>({
  form,
  name,
  label,
  type = "text",
  autoComplete,
}: {
  form: UseFormReturn<T>;
  name: Path<T>;
  label: string;
  type?: string;
  autoComplete?: string;
}) {
  const error = form.formState.errors[name]?.message as string | undefined;
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} type={type} autoComplete={autoComplete} aria-invalid={!!error} {...form.register(name)} />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/** Throwing keeps isSubmitSuccessful false so the form stays up after an error. */
function fail(error: string): never {
  toast.error(error);
  throw new Error(error);
}

function SignInForm({ next, email, onForgot }: { next: string; email: string; onForgot: (email: string) => void }) {
  const form = useForm<PasswordLoginInput>({ resolver: zodResolver(passwordLoginSchema), defaultValues: { email, password: "" } });
  return (
    <form
      onSubmit={form.handleSubmit(async (v) => {
        const result = await signInWithPassword(v, next);
        if (result && !result.ok) fail(result.error);
      })}
      className="space-y-4"
      noValidate
    >
      <Field form={form} name="email" label="อีเมล" type="email" autoComplete="email" />
      <Field form={form} name="password" label="รหัสผ่าน" type="password" autoComplete="current-password" />
      <button
        type="button"
        onClick={() => onForgot(form.getValues("email"))}
        className="text-sm font-medium text-secondary-foreground hover:underline"
      >
        ลืมรหัสผ่าน / ยังไม่เคยตั้งรหัสผ่าน
      </button>
      <Button type="submit" className="w-full" size="lg" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </Button>
    </form>
  );
}

function SignUpForm({ next, email }: { next: string; email: string }) {
  const form = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema), defaultValues: { email, password: "", confirm: "" } });
  if (form.formState.isSubmitSuccessful) {
    return <p className="text-muted-foreground">ส่งอีเมลยืนยันไปแล้ว กดลิงก์ในอีเมลเพื่อเปิดใช้บัญชี แล้วกลับมาเข้าสู่ระบบด้วยรหัสผ่าน</p>;
  }
  return (
    <form
      onSubmit={form.handleSubmit(async (v) => {
        const result = await signUp(v, next);
        if (result && !result.ok) fail(result.error);
      })}
      className="space-y-4"
      noValidate
    >
      <Field form={form} name="email" label="อีเมล" type="email" autoComplete="email" />
      <Field form={form} name="password" label="ตั้งรหัสผ่าน (อย่างน้อย 8 ตัว)" type="password" autoComplete="new-password" />
      <Field form={form} name="confirm" label="ยืนยันรหัสผ่าน" type="password" autoComplete="new-password" />
      <Button type="submit" className="w-full" size="lg" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "กำลังสมัคร…" : "สมัครสมาชิก"}
      </Button>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        การสมัครถือว่าคุณยอมรับ{" "}
        <Link href="/terms" className="underline">ข้อกำหนดการใช้งาน</Link> และ{" "}
        <Link href="/privacy" className="underline">นโยบายความเป็นส่วนตัว</Link>
      </p>
    </form>
  );
}

function EmailOnlyForm({ mode, next, email }: { mode: "link" | "reset"; next: string; email: string }) {
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email } });
  if (form.formState.isSubmitSuccessful) {
    return (
      <p className="text-muted-foreground">
        {mode === "reset"
          ? "ส่งลิงก์ตั้งรหัสผ่านไปที่อีเมลแล้ว กดลิงก์แล้วตั้งรหัสผ่านใหม่ได้เลย"
          : "เช็กอีเมลของคุณแล้วกดลิงก์เพื่อเข้าสู่ระบบ"}
      </p>
    );
  }
  return (
    <form
      onSubmit={form.handleSubmit(async (v) => {
        const result = mode === "reset" ? await sendPasswordReset(v) : await sendMagicLink(v, next);
        if (!result.ok) fail(result.error);
      })}
      className="space-y-4"
      noValidate
    >
      {mode === "reset" && (
        <p className="text-sm text-muted-foreground">เราจะส่งลิงก์ไปที่อีเมล กดแล้วตั้งรหัสผ่านใหม่ได้ ใช้ได้กับบัญชีที่เคยเข้าด้วยลิงก์อีเมลด้วย</p>
      )}
      <Field form={form} name="email" label="อีเมล" type="email" autoComplete="email" />
      <Button type="submit" className="w-full" size="lg" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "กำลังส่ง…" : mode === "reset" ? "ส่งลิงก์ตั้งรหัสผ่าน" : "ส่งลิงก์เข้าสู่ระบบ"}
      </Button>
    </form>
  );
}

const TABS: { mode: Mode; label: string }[] = [
  { mode: "signin", label: "เข้าสู่ระบบ" },
  { mode: "signup", label: "สมัครสมาชิก" },
];

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 rounded-full bg-secondary p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.mode}
            type="button"
            role="tab"
            aria-selected={mode === t.mode}
            onClick={() => setMode(t.mode)}
            className={cn(
              "rounded-full py-2 text-sm font-semibold transition-colors",
              mode === t.mode ? "bg-card text-foreground shadow-sm" : "text-secondary-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mode === "signin" && (
        <SignInForm
          next={next}
          email={email}
          onForgot={(e) => {
            setEmail(e);
            setMode("reset");
          }}
        />
      )}
      {mode === "signup" && <SignUpForm next={next} email={email} />}
      {(mode === "link" || mode === "reset") && <EmailOnlyForm key={mode} mode={mode} next={next} email={email} />}

      <p className="text-center text-sm text-muted-foreground">
        {mode === "link" || mode === "reset" ? (
          <button type="button" onClick={() => setMode("signin")} className="font-medium text-secondary-foreground hover:underline">
            ← กลับไปเข้าสู่ระบบด้วยรหัสผ่าน
          </button>
        ) : (
          <button type="button" onClick={() => setMode("link")} className="font-medium text-secondary-foreground hover:underline">
            ไม่อยากใช้รหัสผ่าน? รับลิงก์เข้าสู่ระบบทางอีเมล
          </button>
        )}
      </p>
    </div>
  );
}
