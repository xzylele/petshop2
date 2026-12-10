import Link from "next/link";
import { CalendarCheck, PawPrint, ShieldCheck, Truck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TRUST = [
  { icon: ShieldCheck, title: "ตรวจสุขภาพโดยสัตวแพทย์", text: "มีสมุดวัคซีนและผลตรวจให้ทุกตัว" },
  { icon: CalendarCheck, title: "นัดดูตัวก่อนจ่ายเต็ม", text: "จองด้วยมัดจำ แล้วมาเจอกันที่ฟาร์ม" },
  { icon: Truck, title: "ส่งอาหารและอุปกรณ์ทั่วไทย", text: "ติดตามพัสดุได้ในหน้าคำสั่งซื้อ" },
];

export function HomeHero() {
  return (
    <>
      <section className="flex flex-wrap items-center gap-12 pb-10 pt-4">
        <div className="flex flex-[1_1_420px] flex-col gap-5">
          <span className="self-start rounded-full bg-secondary px-3.5 py-1.5 text-sm font-semibold text-secondary-foreground">
            ฟาร์มมาตรฐาน · ตรวจสุขภาพทุกตัว
          </span>
          <h1 className="text-4xl font-bold md:text-5xl">
            เพื่อนใหม่ที่แข็งแรง
            <br />
            กับของใช้ที่เลือกมาอย่างดี
          </h1>
          <p className="max-w-lg text-lg leading-relaxed text-muted-foreground">
            ลูกสุนัขและลูกแมวพร้อมประวัติวัคซีนและใบรับรอง นัดดูตัวก่อนตัดสินใจได้
            ส่วนอาหารและอุปกรณ์ส่งถึงบ้านทั่วประเทศ
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/?kind=pet" className={cn(buttonVariants({ size: "lg" }))}>
              ดูสัตว์เลี้ยงทั้งหมด
            </Link>
            <Link href="/?kind=supply" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
              ช้อปอาหารและอุปกรณ์
            </Link>
          </div>
        </div>
        {/* Swap for a real hero photo with next/image */}
        <div className="flex aspect-[5/4] flex-[1_1_420px] items-center justify-center rounded-[1.75rem] bg-picture">
          <PawPrint className="size-20 text-primary/30" aria-hidden />
        </div>
      </section>

      <section className="mb-14 grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-3">
        {TRUST.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-start gap-3.5">
            <Icon className="mt-0.5 size-7 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

const STEPS = [
  { title: "เลือกน้องและจอง", text: "ดูประวัติสุขภาพ แล้วกดจองพร้อมจ่ายมัดจำ" },
  { title: "นัดดูตัวที่ฟาร์ม", text: "เลือกวันเวลาที่สะดวก หรือขอวิดีโอคอลดูตัวก่อน" },
  { title: "รับน้องกลับบ้าน", text: "ชำระส่วนที่เหลือ รับสมุดวัคซีนและคู่มือการเลี้ยง" },
];

export function HowToReserve() {
  return (
    <section id="how" className="mt-16 rounded-[1.75rem] bg-deep px-6 py-12 text-deep-foreground md:px-10">
      <h2 className="text-3xl font-bold">จองสัตว์เลี้ยงใน 3 ขั้นตอน</h2>
      <p className="mt-2 text-deep-foreground/80">ไม่ต้องโอนเต็มจำนวนก่อนเห็นตัวจริง</p>
      <ol className="mt-8 grid gap-6 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="rounded-xl border border-white/15 p-6">
            <span className="font-heading text-4xl font-bold text-gold-strong">{i + 1}</span>
            <p className="mt-2 text-lg font-semibold">{step.title}</p>
            <p className="mt-1 leading-relaxed text-deep-foreground/80">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
