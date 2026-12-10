import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import QRCode from "qrcode";
import { CircleCheck, Clock, Hourglass, XCircle } from "lucide-react";
import { ClearCart } from "@/components/shop/clear-cart";
import { PendingOrderActions } from "@/components/shop/pending-order-actions";
import { SlipUpload } from "@/components/shop/slip-upload";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { promptPayPayload } from "@/lib/payments/promptpay";
import { getPaymentSettings } from "@/lib/payments/settings";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "ชำระเงินด้วยพร้อมเพย์" };

type Order = {
  id: string;
  status: string;
  amount_due_satang: number;
  expires_at: string | null;
  slip_submitted_at: string | null;
  slip_note: string | null;
  shops: { name: string } | null;
};

async function loadCheckout(checkoutId: string) {
  const supabase = await createClient();
  // RLS: the buyer sees their own orders (shops would see theirs, but not this page's QR)
  const { data: orders } = await supabase
    .from("orders")
    .select("id, status, amount_due_satang, expires_at, slip_submitted_at, slip_note, shops(name)")
    .eq("checkout_id", checkoutId)
    .order("created_at")
    .overrideTypes<Order[], { merge: false }>();
  return { orders: orders ?? [], now: Date.now() };
}

function minutesLeft(expiresAt: string | null, now: number) {
  return expiresAt ? Math.ceil((new Date(expiresAt).getTime() - now) / 60000) : null;
}

async function PayPanel({ searchParams }: { searchParams: PageProps<"/checkout/pay">["searchParams"] }) {
  const { checkout } = await searchParams;
  if (typeof checkout !== "string" || !/^[0-9a-f-]{36}$/i.test(checkout)) notFound();

  const user = await getCurrentUser();
  const { orders, now } = await loadCheckout(checkout);
  const mine = orders.length > 0 && user;
  if (!mine) notFound();

  const total = orders.reduce((sum, o) => sum + o.amount_due_satang, 0);
  const first = orders[0];
  const summary = (
    <ul className="space-y-1.5 text-sm">
      {orders.map((o) => (
        <li key={o.id} className="flex justify-between gap-3">
          <span className="text-muted-foreground">{o.shops?.name ?? "ร้านค้า"}</span>
          <span className="tabular-nums">{formatPrice(o.amount_due_satang)}</span>
        </li>
      ))}
      <li className="flex justify-between gap-3 border-t pt-2 font-semibold">
        <span>ยอดโอน</span>
        <span className="tabular-nums">{formatPrice(total)}</span>
      </li>
    </ul>
  );

  if (first.status === "paid" || first.status === "reserved" || first.status === "shipped" || first.status === "completed") {
    return (
      <div className="space-y-4 text-center">
        <CircleCheck className="mx-auto size-12 text-primary" aria-hidden />
        <h1 className="text-3xl font-bold">ชำระเงินเรียบร้อย</h1>
        <p className="text-muted-foreground">ร้านได้รับคำสั่งซื้อแล้ว ติดตามสถานะได้ที่หน้าคำสั่งซื้อของฉัน</p>
        <Link href="/account/orders" className={cn(buttonVariants({ size: "lg" }))}>คำสั่งซื้อของฉัน</Link>
      </div>
    );
  }

  if (first.status !== "pending") {
    return (
      <div className="space-y-4 text-center">
        <XCircle className="mx-auto size-12 text-muted-foreground" aria-hidden />
        <h1 className="text-3xl font-bold">คำสั่งซื้อนี้ถูกยกเลิกแล้ว</h1>
        <p className="text-muted-foreground">ถ้าโอนเงินไปแล้ว ติดต่อร้านพร้อมสลิปเพื่อขอเงินคืน</p>
        <Link href="/cart" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>กลับไปที่ตะกร้า</Link>
      </div>
    );
  }

  if (first.slip_submitted_at) {
    return (
      <div className="space-y-5">
        <div className="space-y-3 text-center">
          <Hourglass className="mx-auto size-12 text-primary" aria-hidden />
          <h1 className="text-3xl font-bold">ได้รับสลิปแล้ว กำลังตรวจสอบ</h1>
          <p className="text-muted-foreground">ร้านจะยืนยันยอดเงินให้เร็วที่สุด สินค้ายังถูกกันไว้ให้คุณระหว่างนี้</p>
        </div>
        {summary}
        <Link href="/account/orders" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>ดูคำสั่งซื้อของฉัน</Link>
      </div>
    );
  }

  const { promptpayId, promptpayName } = await getPaymentSettings();
  if (!promptpayId) {
    return <p className="text-destructive">ร้านยังไม่ได้ตั้งค่าบัญชีพร้อมเพย์ กรุณาติดต่อร้าน</p>;
  }
  const qr = await QRCode.toString(promptPayPayload(promptpayId, total), { type: "svg", margin: 1, width: 260 });
  const left = minutesLeft(first.expires_at, now);

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold">สแกนจ่ายด้วยพร้อมเพย์</h1>
        <p className="font-heading text-4xl font-bold text-deep">{formatPrice(total)}</p>
        {left !== null && (
          <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-4" aria-hidden />
            {left > 0 ? `กันสินค้าไว้ให้อีกประมาณ ${left} นาที` : "เลยเวลาแล้ว ถ้าโอนไปแล้วรีบส่งสลิป"}
          </p>
        )}
      </div>

      {first.slip_note && (
        <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">สลิปก่อนหน้าไม่ผ่าน: {first.slip_note}</p>
      )}

      <div className="mx-auto w-fit rounded-2xl bg-white p-3 ring-1 ring-border" role="img" aria-label={`QR พร้อมเพย์ ยอด ${formatPrice(total)}`}>
        <div className="size-[260px] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        ชื่อบัญชี <span className="font-medium text-foreground">{promptpayName ?? "—"}</span>
        <br />
        เปิดแอปธนาคาร สแกน QR แล้วกดโอน ยอดเงินกรอกให้อัตโนมัติ
      </p>

      {summary}

      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-bold">โอนแล้ว? ส่งสลิป</h2>
        <SlipUpload userId={user.id} checkoutId={checkout} />
      </section>

      <PendingOrderActions orderId={first.id} checkoutId={checkout} showPay={false} />
    </div>
  );
}

export default function PayPage(props: PageProps<"/checkout/pay">) {
  return (
    <div className="mx-auto max-w-md rounded-[1.5rem] border bg-card p-6 sm:p-8">
      {/* The order exists once this page opens, so the cart has done its job */}
      <ClearCart />
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด…</p>}>
        <PayPanel searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
