import Link from "next/link";
import { Suspense } from "react";
import { PawPrint } from "lucide-react";
import { AccountArea, AccountAreaFallback } from "./account-area";
import { CartButton } from "./cart-button";
import { MobileMenu } from "./mobile-menu";
import { NAV } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-heading text-xl font-bold text-deep">
          <PawPrint className="size-6 text-primary" aria-hidden />
          PetShop
        </Link>
        <nav className="hidden gap-6 text-[15px] font-medium text-secondary-foreground lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="whitespace-nowrap hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {/* Per-user, so it streams in; the rest of the header stays static */}
          <Suspense fallback={<AccountAreaFallback />}>
            <AccountArea />
          </Suspense>
          <CartButton />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
