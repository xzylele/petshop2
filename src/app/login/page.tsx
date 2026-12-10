import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : "/"} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <div className="mx-auto max-w-md space-y-6 rounded-xl border bg-card p-8">
      <h1 className="text-4xl font-bold">เข้าสู่ระบบ</h1>
      <Suspense>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
