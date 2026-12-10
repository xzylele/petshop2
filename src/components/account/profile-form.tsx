"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { updateProfile } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { profileSchema, type ProfileInput } from "@/lib/validations/account";

export function ProfileForm({
  email,
  defaultName,
  defaultPhone,
}: {
  email: string | null;
  defaultName: string;
  defaultPhone: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: defaultName,
      phone: defaultPhone,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const res = await updateProfile(values);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("บันทึกข้อมูลส่วนตัวแล้ว");
      router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-xl border bg-card p-6">
      <div>
        <h2 className="text-2xl font-bold">ข้อมูลส่วนตัว</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          ใช้แสดงชื่อเมื่อรีวิวสินค้า และเติมข้อมูลผู้รับหรือเบอร์ติดต่อนัดดูสัตว์เลี้ยงให้อัตโนมัติ
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {email && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="account-email">อีเมลบัญชี</Label>
            <Input id="account-email" value={email} disabled readOnly />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="full_name">ชื่อ - นามสกุล</Label>
          <Input
            id="full_name"
            autoComplete="name"
            placeholder="เช่น สมชาย ใจดี"
            aria-invalid={!!errors.full_name}
            {...form.register("full_name")}
          />
          {errors.full_name && (
            <p className="text-sm text-destructive">{errors.full_name.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="profile_phone">เบอร์โทรศัพท์</Label>
          <Input
            id="profile_phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0812345678"
            aria-invalid={!!errors.phone}
            {...form.register("phone")}
          />
          {errors.phone && (
            <p className="text-sm text-destructive">{errors.phone.message}</p>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "กำลังบันทึก…" : "บันทึกโปรไฟล์"}
        </Button>
      </div>
    </form>
  );
}
