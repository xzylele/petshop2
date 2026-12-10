"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { updatePassword } from "@/app/login/actions";
import { Field } from "@/app/login/login-form";
import { Button } from "@/components/ui/button";
import { newPasswordSchema, type NewPasswordInput } from "@/lib/validations/auth";

export function PasswordForm() {
  const form = useForm<NewPasswordInput>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirm: "" } });

  if (form.formState.isSubmitSuccessful) {
    return (
      <p className="text-muted-foreground">
        ตั้งรหัสผ่านแล้ว ครั้งหน้าเข้าสู่ระบบด้วยอีเมลและรหัสผ่านนี้ได้เลย{" "}
        <Link href="/" className="font-medium underline">กลับหน้าร้าน</Link>
      </p>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(async (v) => {
        const result = await updatePassword(v);
        if (!result.ok) {
          toast.error(result.error);
          throw new Error(result.error);
        }
        toast.success("ตั้งรหัสผ่านแล้ว");
      })}
      className="space-y-4"
      noValidate
    >
      <Field form={form} name="password" label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)" type="password" autoComplete="new-password" />
      <Field form={form} name="confirm" label="ยืนยันรหัสผ่าน" type="password" autoComplete="new-password" />
      <Button type="submit" className="w-full" size="lg" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "กำลังบันทึก…" : "บันทึกรหัสผ่าน"}
      </Button>
    </form>
  );
}
