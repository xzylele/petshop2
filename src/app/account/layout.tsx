import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountNav } from "@/components/account/account-nav";

export const metadata: Metadata = {
  title: { default: "บัญชีของฉัน", template: "%s | บัญชีของฉัน" },
};

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="space-y-6">
      <Suspense>
        <AccountNav />
      </Suspense>
      {children}
    </div>
  );
}
