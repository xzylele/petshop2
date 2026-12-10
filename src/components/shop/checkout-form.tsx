"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Lock, Plus, QrCode } from "lucide-react";
import { toast } from "sonner";
import { startCheckout } from "@/app/checkout/actions";
import { ADDRESS_FIELDS, formatFullAddress } from "@/components/account/address-book";
import { DiscountCodeField, type AppliedDiscount } from "@/components/shop/discount-code-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/format";
import { MAX_ADDRESSES, type SavedAddress } from "@/lib/validations/account";
import {
  addressSchema,
  thaiPhone,
  type AddressInput,
} from "@/lib/validations/checkout";
import { amountDueNow, cartKey, cartShipping, cartSubtotal, groupByShop, useCart } from "@/stores/cart";

const subscribe = () => () => {};

/** Next 7 days starting tomorrow, as YYYY-MM-DD in local time. */
function visitDays() {
  const days: { value: string; dow: string; date: string }[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    days.push({
      value,
      dow: d.toLocaleDateString("th-TH", { weekday: "short" }),
      date: d.toLocaleDateString("th-TH", { day: "numeric", month: "short" }),
    });
  }
  return days;
}

export function CheckoutForm({
  defaultName = "",
  defaultPhone = "",
  savedAddresses = [],
}: {
  defaultName?: string;
  defaultPhone?: string;
  savedAddresses?: SavedAddress[];
}) {
  const items = useCart((s) => s.items);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [visitDate, setVisitDate] = useState<string>();
  const [phone, setPhone] = useState(defaultPhone);
  const [phoneError, setPhoneError] = useState<string>();
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    savedAddresses[0]?.id ?? "new",
  );
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [pending, startTransition] = useTransition();
  const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
  // Dates depend on "today", so only compute them in the browser
  const days = useMemo(() => (hydrated ? visitDays() : []), [hydrated]);

  const form = useForm<AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      recipient_name: defaultName,
      phone: defaultPhone,
      line1: "",
      subdistrict: "",
      district: "",
      province: "",
      postal_code: "",
    },
  });
  const { errors } = form.formState;

  if (!hydrated) return <p className="text-muted-foreground">กำลังโหลด…</p>;

  if (items.length === 0) {
    return (
      <p className="text-muted-foreground">
        ตะกร้าว่าง <Link href="/" className="underline">เลือกซื้อสินค้า</Link>
      </p>
    );
  }

  const pets = items.filter((i) => i.kind === "pet");
  const supplies = items.filter((i) => i.kind === "supply");
  const hasPet = pets.length > 0;
  const hasSupply = supplies.length > 0;
  // Each shop with supplies charges its own fee; the server recomputes all of it
  const shipping = cartShipping(items);
  const shippingShops = groupByShop(items).filter((g) => g.items.some((i) => i.kind === "supply"));
  const groups = groupByShop(items);
  const discountLines = (discount?.perShop ?? [])
    .map((d) => ({ ...d, shopName: groups.find((g) => g.shopId === d.shopId)?.shopName ?? "ร้านค้า" }))
    .filter((d) => d.discountSatang > 0);
  const discountTotal = discountLines.reduce((n, d) => n + d.discountSatang, 0);
  const dueNow = amountDueNow(items) + shipping - discountTotal;
  const pickedSavedAddress =
    selectedAddressId !== "new" ? savedAddresses.find((a) => a.id === selectedAddressId) : undefined;
  const canSaveMore = savedAddresses.length < MAX_ADDRESSES;

  function submit(address?: AddressInput, shouldSaveAddress = false) {
    if (hasPet && !visitDate) {
      toast.error("กรุณาเลือกวันนัดดูตัว");
      return;
    }
    let contactPhone: string | undefined;
    if (hasPet) {
      const checked = thaiPhone.safeParse(phone);
      if (!checked.success) {
        setPhoneError(checked.error.issues[0].message);
        document.getElementById("contact-phone")?.focus();
        return;
      }
      contactPhone = checked.data;
    }
    startTransition(async () => {
      // Only ids and quantities go to the server; it looks up prices itself
      const result = await startCheckout({
        items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
        hasPet,
        hasSupply,
        visitDate,
        contactPhone,
        address,
        saveAddress: shouldSaveAddress,
        discountCode: discount?.code,
      });
      // Success redirects to the QR page, so reaching here means it failed
      if (result && !result.ok) toast.error(result.error);
    });
  }

  const onSubmit = hasSupply
    ? pickedSavedAddress
      ? (e: React.FormEvent) => {
          e.preventDefault();
          submit(
            {
              recipient_name: pickedSavedAddress.recipient_name,
              phone: pickedSavedAddress.phone,
              line1: pickedSavedAddress.line1,
              subdistrict: pickedSavedAddress.subdistrict,
              district: pickedSavedAddress.district,
              province: pickedSavedAddress.province,
              postal_code: pickedSavedAddress.postal_code,
            },
            false,
          );
        }
      : form.handleSubmit((address) => submit(address, saveNewAddress && canSaveMore))
    : (e: React.FormEvent) => {
        e.preventDefault();
        submit();
      };

  return (
    <form onSubmit={onSubmit} noValidate className="grid items-start gap-8 lg:grid-cols-[1fr_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        {hasPet && (
          <section className="rounded-xl border bg-card p-6">
            <h2 className="text-2xl font-bold">จองสัตว์เลี้ยง</h2>
            <ul className="mt-4 divide-y">
              {pets.map((p) => (
                <li key={p.productId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-sm text-muted-foreground">
                    ราคาเต็ม {formatPrice(p.priceSatang)} ·{" "}
                    <span className="font-semibold text-deep">
                      {p.depositSatang != null ? `มัดจำ ${formatPrice(p.depositSatang)}` : "ชำระเต็มจำนวน"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <fieldset className="mt-4">
              <legend className="mb-3 font-semibold">เลือกวันนัดดูตัวที่ฟาร์ม</legend>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
                {days.map((d) => {
                  const selected = visitDate === d.value;
                  return (
                    <label
                      key={d.value}
                      className={`flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-lg border-[1.5px] text-center transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                        selected ? "border-deep bg-deep text-deep-foreground" : "border-input bg-background hover:border-line"
                      }`}
                    >
                      <input
                        type="radio"
                        name="visitDate"
                        value={d.value}
                        checked={selected}
                        onChange={() => setVisitDate(d.value)}
                        className="sr-only"
                      />
                      <span className="text-xs">{d.dow}</span>
                      <span className="font-semibold">{d.date}</span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">เวลา 10:00–17:00 ทางร้านจะโทรยืนยันอีกครั้ง</p>
            </fieldset>

            <div className="mt-5 max-w-xs space-y-1.5">
              <Label htmlFor="contact-phone">เบอร์โทรสำหรับยืนยันนัด</Label>
              <Input
                id="contact-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812345678"
                value={phone}
                aria-invalid={!!phoneError}
                aria-describedby={phoneError ? "contact-phone-error" : undefined}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (phoneError) setPhoneError(undefined);
                }}
              />
              {phoneError && (
                <p id="contact-phone-error" className="text-sm text-destructive">
                  {phoneError}
                </p>
              )}
            </div>
          </section>
        )}

        {hasSupply && (
          <section className="space-y-4 rounded-xl border bg-card p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-2xl font-bold">ที่อยู่จัดส่ง</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  สำหรับอาหารและอุปกรณ์ ส่วนสัตว์เลี้ยงรับที่ฟาร์ม
                </p>
              </div>
              <Link href="/account" className="text-sm font-medium text-secondary-foreground hover:underline">
                จัดการสมุดที่อยู่
              </Link>
            </div>

            {savedAddresses.length > 0 && (
              <fieldset className="space-y-2.5">
                <legend className="sr-only">เลือกที่อยู่จัดส่ง</legend>
                {savedAddresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <label
                      key={addr.id}
                      className={`block cursor-pointer rounded-xl p-4 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                        selected
                          ? "border-2 border-primary bg-secondary/60"
                          : "border-[1.5px] border-input bg-background hover:border-line"
                      }`}
                    >
                      <input
                        type="radio"
                        name="savedAddress"
                        value={addr.id}
                        checked={selected}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="sr-only"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          {addr.recipient_name}{" "}
                          <span className="font-normal text-muted-foreground">· {addr.phone}</span>
                        </span>
                        {addr.is_default && <Badge variant="secondary">ค่าเริ่มต้น</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{formatFullAddress(addr)}</p>
                    </label>
                  );
                })}

                <label
                  className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                    selectedAddressId === "new"
                      ? "border-2 border-primary bg-secondary/60 text-foreground"
                      : "border-[1.5px] border-dashed border-input bg-background text-secondary-foreground hover:border-line"
                  }`}
                >
                  <input
                    type="radio"
                    name="savedAddress"
                    value="new"
                    checked={selectedAddressId === "new"}
                    onChange={() => setSelectedAddressId("new")}
                    className="sr-only"
                  />
                  <Plus className="size-4 text-primary" aria-hidden />
                  ใช้ที่อยู่อื่น / กรอกที่อยู่ใหม่
                </label>
              </fieldset>
            )}

            {!pickedSavedAddress && (
              <div className="space-y-4 pt-1">
                <div className="grid gap-4 sm:grid-cols-2">
                  {ADDRESS_FIELDS.map((f) => (
                    <div key={f.name} className={`space-y-1.5 ${f.wide ? "sm:col-span-2" : ""}`}>
                      <Label htmlFor={f.name}>{f.label}</Label>
                      <Input
                        id={f.name}
                        autoComplete={f.autoComplete}
                        inputMode={f.inputMode}
                        aria-invalid={!!errors[f.name]}
                        aria-describedby={errors[f.name] ? `${f.name}-error` : undefined}
                        {...form.register(f.name)}
                      />
                      {errors[f.name] && (
                        <p id={`${f.name}-error`} className="text-sm text-destructive">
                          {errors[f.name]?.message}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {canSaveMore && (
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={saveNewAddress}
                      onChange={(e) => setSaveNewAddress(e.target.checked)}
                      className="size-4 accent-primary"
                    />
                    บันทึกที่อยู่นี้ไว้ในสมุดที่อยู่สำหรับครั้งถัดไป
                  </label>
                )}
              </div>
            )}
          </section>
        )}

        <section className="flex items-center gap-4 rounded-xl border bg-card p-6">
          <QrCode className="size-8 shrink-0 text-primary" aria-hidden />
          <div>
            <h2 className="font-heading text-2xl font-bold">ชำระด้วยพร้อมเพย์</h2>
            <p className="text-sm text-muted-foreground">หน้าถัดไปจะแสดง QR พร้อมยอดเงิน สแกนจ่ายผ่านแอปธนาคาร แล้วส่งสลิปให้ร้านตรวจ</p>
          </div>
        </section>
      </div>

      <aside className="flex flex-col gap-3 rounded-xl border bg-card p-6 lg:sticky lg:top-24">
        <h2 className="text-2xl font-bold">สรุปคำสั่งซื้อ</h2>
        <ul className="space-y-2 text-sm">
          {supplies.map((s) => (
            <li key={cartKey(s)} className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                {s.name}{s.variantName ? ` (${s.variantName})` : ""} × {s.quantity}
              </span>
              <span>{formatPrice(s.priceSatang * s.quantity)}</span>
            </li>
          ))}
          {pets.map((p) => (
            <li key={p.productId} className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                {p.depositSatang != null ? "มัดจำ" : ""} {p.name}
              </span>
              <span>{formatPrice(p.depositSatang ?? p.priceSatang)}</span>
            </li>
          ))}
          {shippingShops.map((g) => (
            <li key={g.shopId} className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                ค่าจัดส่ง{shippingShops.length > 1 ? ` · ${g.shopName}` : ""}
              </span>
              <span>{g.shippingSatang > 0 ? formatPrice(g.shippingSatang) : "ฟรี"}</span>
            </li>
          ))}
          {discountLines.map((d) => (
            <li key={d.shopId} className="flex justify-between gap-3 font-medium text-primary">
              <span>
                ส่วนลด {discount?.code}
                {groups.length > 1 ? ` · ${d.shopName}` : ""}
              </span>
              <span>−{formatPrice(d.discountSatang)}</span>
            </li>
          ))}
        </ul>
        <DiscountCodeField items={items} applied={discount} onChange={setDiscount} />
        <div className="h-px bg-border" />
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">ชำระวันนี้</span>
          <span className="font-heading text-2xl font-bold text-deep">{formatPrice(dueNow)}</span>
        </div>
        {hasPet && pets.some((p) => p.depositSatang != null) && (
          <p className="text-sm text-muted-foreground">
            ส่วนที่เหลือ {formatPrice(cartSubtotal(pets) - pets.reduce((n, p) => n + (p.depositSatang ?? p.priceSatang), 0))}{" "}
            ชำระวันรับน้อง
          </p>
        )}
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
          <Lock aria-hidden />
          {pending ? "กำลังสร้างคำสั่งซื้อ…" : "ไปหน้าสแกนจ่าย"}
        </Button>
        <p className="text-xs leading-relaxed text-muted-foreground">
          ยอดสุดท้ายคำนวณจากราคาและสต็อกล่าสุดของร้าน สินค้าจะถูกกันไว้ให้ 30 นาทีระหว่างโอนเงินและส่งสลิป ดู{" "}
          <Link href="/refund-policy" className="underline">การจัดส่งและคืนเงิน</Link>
        </p>
      </aside>
    </form>
  );
}
