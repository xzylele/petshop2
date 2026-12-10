import type { Metadata } from "next";
import { Anuphan, IBM_Plex_Sans_Thai } from "next/font/google";
import Link from "next/link";
import { SiteHeader } from "@/components/shop/site-header";
import { POLICY_LINKS } from "@/lib/legal";
import { siteUrl } from "@/lib/site";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Body text: IBM Plex Sans Thai. Headings: Anuphan (see h1-h3 in globals.css).
const bodyFont = IBM_Plex_Sans_Thai({
  variable: "--font-sans",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
});

const headingFont = Anuphan({
  variable: "--font-heading",
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
});

const description = "ตลาดสัตว์เลี้ยง อาหาร และอุปกรณ์ จากร้านที่ผ่านการตรวจสอบ ชำระผ่านพร้อมเพย์อย่างปลอดภัย";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "PetShop", template: "%s | PetShop" },
  description,
  openGraph: { type: "website", siteName: "PetShop", locale: "th_TH", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${bodyFont.variable} ${headingFont.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t bg-card">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-4 py-8 text-sm text-muted-foreground">
            <span>© PetShop · [เลขทะเบียนใบอนุญาตประกอบกิจการค้าสัตว์]</span>
            <nav aria-label="นโยบาย" className="flex flex-wrap gap-x-4 gap-y-1">
              {POLICY_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="hover:text-foreground hover:underline">
                  {l.label}
                </Link>
              ))}
              <Link href="/account/complaints/new" className="hover:text-foreground hover:underline">
                แจ้งปัญหา
              </Link>
            </nav>
          </div>
        </footer>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
