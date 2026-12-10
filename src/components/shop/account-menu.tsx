"use client";

import Link from "next/link";
import { useTransition } from "react";
import { KeyRound, LogOut, MapPin, Package, Settings, ShoppingBag, Store, UserRound } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const itemClass = "min-h-10 px-2.5 text-[15px]";

export function AccountMenu({
  email,
  fullName,
  isAdmin,
  hasShop,
}: {
  email: string | null;
  fullName?: string | null;
  isAdmin: boolean;
  hasShop: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="เมนูบัญชี"
        className="flex size-11 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors outline-none hover:bg-secondary/70 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-secondary/70"
      >
        <UserRound className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-2">
            <span className="block text-xs text-muted-foreground">เข้าสู่ระบบเป็น</span>
            <span className="block truncate text-sm font-semibold text-foreground">
              {fullName || email || "บัญชีของคุณ"}
            </span>
            {fullName && email && (
              <span className="block truncate text-xs font-normal text-muted-foreground">{email}</span>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={itemClass} render={<Link href="/account" />}>
          <MapPin aria-hidden />
          โปรไฟล์และที่อยู่
        </DropdownMenuItem>
        <DropdownMenuItem className={itemClass} render={<Link href="/account/orders" />}>
          <Package aria-hidden />
          คำสั่งซื้อของฉัน
        </DropdownMenuItem>
        <DropdownMenuItem className={itemClass} render={<Link href="/account/password" />}>
          <KeyRound aria-hidden />
          ตั้งรหัสผ่าน
        </DropdownMenuItem>
        <DropdownMenuItem className={itemClass} render={<Link href="/cart" />}>
          <ShoppingBag aria-hidden />
          ตะกร้าสินค้า
        </DropdownMenuItem>
        <DropdownMenuItem className={itemClass} render={<Link href={hasShop ? "/seller" : "/sell"} />}>
          <Store aria-hidden />
          {hasShop ? "ร้านของฉัน" : "เปิดร้านกับเรา"}
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem className={itemClass} render={<Link href="/admin" />}>
            <Settings aria-hidden />
            ดูแลแพลตฟอร์ม
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={itemClass}
          variant="destructive"
          disabled={pending}
          onClick={() => startTransition(() => signOut())}
        >
          <LogOut aria-hidden />
          {pending ? "กำลังออกจากระบบ…" : "ออกจากระบบ"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
