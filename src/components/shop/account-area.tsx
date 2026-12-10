import Link from "next/link";
import { Settings } from "lucide-react";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getCurrentUser } from "@/lib/auth";
import { AccountMenu } from "./account-menu";

/** Login link, or account menu (+ admin shortcut). Reads the session, so render inside <Suspense>. */
export async function AccountArea() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <Link href="/login" className="text-sm font-medium whitespace-nowrap text-secondary-foreground hover:text-foreground">
        เข้าสู่ระบบ
      </Link>
    );
  }

  return (
    <>
      {user.isAdmin && (
        <Link
          href="/admin"
          className="hidden items-center gap-1.5 rounded-full bg-deep px-3.5 py-1.5 text-sm font-semibold text-deep-foreground hover:bg-deep/90 sm:flex"
        >
          <Settings className="size-4" aria-hidden />
          ดูแลแพลตฟอร์ม
        </Link>
      )}
      <NotificationBell />
      <AccountMenu
        email={user.email}
        fullName={user.fullName}
        isAdmin={user.isAdmin}
        hasShop={!!user.shop}
      />
    </>
  );
}

/** Same footprint as the menu button, so the header doesn't jump while it loads. */
export function AccountAreaFallback() {
  return <span className="size-11 rounded-full bg-secondary/60" aria-hidden />;
}
