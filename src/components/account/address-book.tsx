"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Check, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteAddress, saveAddress, setDefaultAddress } from "@/app/account/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MAX_ADDRESSES,
  savedAddressSchema,
  type SavedAddress,
  type SavedAddressInput,
} from "@/lib/validations/account";
import type { AddressInput } from "@/lib/validations/checkout";

export const ADDRESS_FIELDS: {
  name: keyof AddressInput;
  label: string;
  autoComplete?: string;
  inputMode?: "numeric" | "tel";
  wide?: boolean;
}[] = [
  { name: "recipient_name", label: "ชื่อผู้รับ", autoComplete: "name" },
  { name: "phone", label: "เบอร์โทร", autoComplete: "tel", inputMode: "tel" },
  { name: "line1", label: "บ้านเลขที่ ถนน ซอย", autoComplete: "address-line1", wide: true },
  { name: "subdistrict", label: "แขวง / ตำบล" },
  { name: "district", label: "เขต / อำเภอ" },
  { name: "province", label: "จังหวัด", autoComplete: "address-level1" },
  { name: "postal_code", label: "รหัสไปรษณีย์", autoComplete: "postal-code", inputMode: "numeric" },
];

export function formatFullAddress(a: AddressInput) {
  return `${a.line1} ${a.subdistrict} ${a.district} ${a.province} ${a.postal_code}`;
}

function AddressEditor({
  editing,
  defaultName,
  defaultPhone,
  isFirst,
  onCancel,
  onSaved,
}: {
  editing: SavedAddress | null;
  defaultName: string;
  defaultPhone: string;
  isFirst: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<SavedAddressInput>({
    resolver: zodResolver(savedAddressSchema),
    defaultValues: editing
      ? {
          recipient_name: editing.recipient_name,
          phone: editing.phone,
          line1: editing.line1,
          subdistrict: editing.subdistrict,
          district: editing.district,
          province: editing.province,
          postal_code: editing.postal_code,
          is_default: editing.is_default,
        }
      : {
          recipient_name: defaultName,
          phone: defaultPhone,
          line1: "",
          subdistrict: "",
          district: "",
          province: "",
          postal_code: "",
          is_default: isFirst,
        },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const res = await saveAddress(editing?.id ?? null, values);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "อัปเดตที่อยู่แล้ว" : "เพิ่มที่อยู่จัดส่งแล้ว");
      onSaved();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-xl border bg-background p-5">
      <h3 className="text-lg font-bold">{editing ? "แก้ไขที่อยู่จัดส่ง" : "เพิ่มที่อยู่จัดส่งใหม่"}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {ADDRESS_FIELDS.map((f) => (
          <div key={f.name} className={`space-y-1.5 ${f.wide ? "sm:col-span-2" : ""}`}>
            <Label htmlFor={`addr-${f.name}`}>{f.label}</Label>
            <Input
              id={`addr-${f.name}`}
              autoComplete={f.autoComplete}
              inputMode={f.inputMode}
              aria-invalid={!!errors[f.name]}
              {...form.register(f.name)}
            />
            {errors[f.name] && (
              <p className="text-sm text-destructive">{errors[f.name]?.message}</p>
            )}
          </div>
        ))}
      </div>

      {!isFirst && !(editing?.is_default) && (
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" {...form.register("is_default")} />
          ตั้งเป็นที่อยู่เริ่มต้นสำหรับคำสั่งซื้อถัดไป
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "กำลังบันทึก…" : editing ? "บันทึกการแก้ไข" : "บันทึกที่อยู่"}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
          ยกเลิก
        </Button>
      </div>
    </form>
  );
}

export function AddressBook({
  addresses,
  defaultName,
  defaultPhone,
}: {
  addresses: SavedAddress[];
  defaultName: string;
  defaultPhone: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"closed" | "new" | string>("closed");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const editingAddress =
    mode !== "closed" && mode !== "new" ? (addresses.find((a) => a.id === mode) ?? null) : null;

  return (
    <section className="space-y-5 rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">สมุดที่อยู่จัดส่ง</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            เลือกใช้ได้ทันทีในหน้าชำระเงินสำหรับอาหารและอุปกรณ์ ({addresses.length}/{MAX_ADDRESSES})
          </p>
        </div>
        {mode === "closed" && addresses.length < MAX_ADDRESSES && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setConfirmDeleteId(null);
              setMode("new");
            }}
          >
            <Plus aria-hidden />
            เพิ่มที่อยู่ใหม่
          </Button>
        )}
      </div>

      {mode !== "closed" && (
        <AddressEditor
          key={mode}
          editing={editingAddress}
          defaultName={defaultName}
          defaultPhone={defaultPhone}
          isFirst={addresses.length === 0}
          onCancel={() => setMode("closed")}
          onSaved={() => {
            setMode("closed");
            router.refresh();
          }}
        />
      )}

      {addresses.length === 0 ? (
        mode === "closed" && (
          <div className="space-y-3 rounded-xl border border-dashed bg-background/60 p-8 text-center">
            <MapPin className="mx-auto size-10 text-primary/40" aria-hidden />
            <p className="font-semibold">ยังไม่มีที่อยู่จัดส่งที่บันทึกไว้</p>
            <p className="text-sm text-muted-foreground">
              เพิ่มที่อยู่ไว้ล่วงหน้าเพื่อไม่ต้องกรอกซ้ำทุกครั้งที่สั่งซื้อ
            </p>
            <Button type="button" onClick={() => setMode("new")}>
              <Plus aria-hidden />
              เพิ่มที่อยู่แรกของคุณ
            </Button>
          </div>
        )
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <li
              key={addr.id}
              className="flex flex-col justify-between gap-4 rounded-xl border bg-background p-5"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {addr.recipient_name}{" "}
                    <span className="font-normal text-muted-foreground">· {addr.phone}</span>
                  </p>
                  {addr.is_default && <Badge variant="secondary">ค่าเริ่มต้น</Badge>}
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {formatFullAddress(addr)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                {!addr.is_default && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={pending}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await setDefaultAddress(addr.id);
                        if (!res.ok) {
                          toast.error(res.error);
                          return;
                        }
                        toast.success("ตั้งเป็นที่อยู่เริ่มต้นแล้ว");
                        router.refresh();
                      });
                    }}
                  >
                    <Check aria-hidden />
                    ตั้งเป็นค่าเริ่มต้น
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={pending}
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setMode(addr.id);
                  }}
                >
                  <Pencil aria-hidden />
                  แก้ไข
                </Button>

                {confirmDeleteId === addr.id ? (
                  <span className="ml-auto inline-flex items-center gap-1">
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      disabled={pending}
                      onClick={() => {
                        startTransition(async () => {
                          const res = await deleteAddress(addr.id);
                          if (!res.ok) {
                            toast.error(res.error);
                            return;
                          }
                          toast.success("ลบที่อยู่แล้ว");
                          setConfirmDeleteId(null);
                          if (mode === addr.id) setMode("closed");
                          router.refresh();
                        });
                      }}
                    >
                      ยืนยันลบ
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={pending}
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      ยกเลิก
                    </Button>
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="ml-auto"
                    disabled={pending}
                    onClick={() => setConfirmDeleteId(addr.id)}
                  >
                    <Trash2 aria-hidden />
                    ลบ
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
