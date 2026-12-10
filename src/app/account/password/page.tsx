import type { Metadata } from "next";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "ตั้งรหัสผ่าน" };

// Sign-in is enforced by proxy.ts (/account is a protected prefix)
export default function PasswordPage() {
  return (
    <div className="mx-auto max-w-md space-y-6 rounded-xl border bg-card p-8">
      <h1 className="text-3xl font-bold">ตั้งรหัสผ่าน</h1>
      <PasswordForm />
    </div>
  );
}
