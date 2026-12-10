"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/account", label: "โปรไฟล์และที่อยู่" },
  { href: "/account/orders", label: "คำสั่งซื้อของฉัน" },
  { href: "/account/notifications", label: "การแจ้งเตือน" },
  { href: "/account/complaints", label: "แจ้งปัญหา" },
  { href: "/account/password", label: "ตั้งรหัสผ่าน" },
];

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="เมนูบัญชีผู้ใช้"
      className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-5 py-3 text-sm font-medium"
    >
      <span className="mr-2 font-heading text-base font-bold text-deep">บัญชีของฉัน</span>
      {LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-3.5 py-1.5 transition-colors",
              active
                ? "bg-secondary font-semibold text-secondary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
