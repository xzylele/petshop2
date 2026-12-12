"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, MessageSquareWarning, PackageCheck, ShoppingBag } from "lucide-react";
import { markAllNotificationsRead } from "@/app/account/notifications/actions";
import type { Notification } from "@/lib/notifications";
import { cn } from "@/lib/utils";

const ICONS = { back_in_stock: PackageCheck, complaint: MessageSquareWarning, order: ShoppingBag } as const;

/**
 * Opening the list marks everything read (the bell clears), but the items
 * that were new when you arrived stay highlighted until you leave.
 */
export function NotificationList({ items }: { items: Notification[] }) {
  const [fresh] = useState(() => new Set(items.filter((n) => !n.read_at).map((n) => n.id)));

  useEffect(() => {
    if (fresh.size > 0) void markAllNotificationsRead();
  }, [fresh]);

  if (items.length === 0) {
    return (
      <div className="space-y-2 rounded-xl border bg-card p-10 text-center">
        <Bell className="mx-auto size-10 text-primary/40" aria-hidden />
        <p className="font-semibold">ยังไม่มีการแจ้งเตือน</p>
        <p className="text-sm text-muted-foreground">เรื่องคำสั่งซื้อ เรื่องที่แจ้งปัญหา และสินค้าที่รอของกลับมา จะแสดงที่นี่</p>
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-xl border bg-card">
      {items.map((n) => {
        const Icon = ICONS[n.kind as keyof typeof ICONS] ?? Bell;
        const isNew = fresh.has(n.id);
        const content = (
          <div className={cn("flex gap-3 p-4", isNew && "bg-gold/40")}>
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {n.title}
                {isNew && <span className="ml-2 rounded-full bg-destructive px-2 py-0.5 text-xs text-white">ใหม่</span>}
              </p>
              {n.body && <p className="text-sm text-secondary-foreground">{n.body}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {new Date(n.created_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
          </div>
        );
        return (
          <li key={n.id}>
            {n.link ? (
              <Link href={n.link} className="block hover:bg-secondary/50">
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
