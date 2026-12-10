"use client";

import { Dialog } from "@base-ui/react/dialog";
import Form from "next/form";
import Link from "next/link";
import { useState } from "react";
import { Menu, PawPrint, Search, X } from "lucide-react";
import { NAV } from "./nav-links";

/** Slide-in menu for small screens; the desktop header shows the links inline. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="เปิดเมนู"
        className="flex size-11 items-center justify-center rounded-full text-secondary-foreground outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
      >
        <Menu className="size-6" aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/30 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,85vw)] flex-col gap-6 bg-background p-5 shadow-xl outline-none transition-transform duration-200 ease-out data-ending-style:translate-x-full data-starting-style:translate-x-full">
          <div className="flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 font-heading text-xl font-bold text-deep">
              <PawPrint className="size-6 text-primary" aria-hidden />
              PetShop
            </Dialog.Title>
            <Dialog.Close
              aria-label="ปิดเมนู"
              className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>

          <Form action="/" role="search" className="relative" onSubmit={close}>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              maxLength={100}
              placeholder="ค้นหาสินค้า"
              aria-label="ค้นหาสินค้า"
              className="h-11 w-full rounded-full border border-input bg-card pr-4 pl-10 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </Form>

          <nav className="flex flex-col">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={close}
                className="flex min-h-12 items-center border-b border-border text-lg font-medium text-secondary-foreground hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/account"
              onClick={close}
              className="flex min-h-12 items-center border-b border-border text-lg font-medium text-secondary-foreground hover:text-foreground"
            >
              โปรไฟล์และที่อยู่
            </Link>
            <Link
              href="/account/orders"
              onClick={close}
              className="flex min-h-12 items-center border-b border-border text-lg font-medium text-secondary-foreground hover:text-foreground"
            >
              คำสั่งซื้อของฉัน
            </Link>
          </nav>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
