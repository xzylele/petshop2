import Link from "next/link";
import { Bell } from "lucide-react";
import { getUnreadCount } from "@/lib/notifications";

/** Header bell for signed-in users. Reads the session: render inside <Suspense>. */
export async function NotificationBell() {
  const unread = await getUnreadCount();
  const label = unread > 0 ? `การแจ้งเตือน ${unread} รายการใหม่` : "การแจ้งเตือน";

  return (
    <Link
      href="/account/notifications"
      aria-label={label}
      title={label}
      className="relative flex size-11 items-center justify-center rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/70"
    >
      <Bell className="size-5" aria-hidden />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-white"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
