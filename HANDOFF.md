# PetShop: คู่มือส่งต่องาน

เอกสารนี้สำหรับคนที่จะมาพัฒนาต่อ อ่านจบแล้วควรรันโปรเจกต์ได้ และเข้าใจว่าระบบทำงานอย่างไร อะไรตัดสินใจไปแล้ว และอะไรยังค้าง

> **repo นี้เป็น public** ห้าม commit ไฟล์ `.env.local`, key ลับ, เลขบัญชี หรือข้อมูลส่วนตัวของใครก็ตาม

---

## 1. ภาพรวม

PetShop เป็น **marketplace ซื้อขายสัตว์เลี้ยงและอุปกรณ์สัตว์เลี้ยง** มีหลายร้านค้าอยู่ในแพลตฟอร์มเดียว

| ผู้ใช้ | ทำอะไรได้ |
|---|---|
| ลูกค้า | ค้นหาและกรองสินค้า, ใส่ตะกร้า, จ่ายเงินด้วย PromptPay QR และแนบสลิป, ติดตามคำสั่งซื้อ, รีวิว, ขอแจ้งเตือนเมื่อของกลับมามี, แจ้งปัญหา |
| ร้านค้า | สมัครเปิดร้าน (รอแอดมินอนุมัติ), จัดการสินค้าและตัวเลือกสินค้า, โค้ดส่วนลด, จัดการคำสั่งซื้อ, ดูรายงานยอดขาย, ตอบเรื่องร้องเรียน |
| แอดมิน | อนุมัติร้านและใบอนุญาตค้าสัตว์, ตรวจสลิป, จัดการคำสั่งซื้อ, โอนเงินให้ร้าน, ดูรายงานรวม, จัดการเรื่องร้องเรียน, ตั้งค่าเลข PromptPay |

- เว็บจริง: https://petshop2-iota.vercel.app
- GitHub: `xzylele/petshop2` (branch `main`)
- Hosting: Vercel, project `petshop2`
- ฐานข้อมูล, auth และไฟล์: Supabase

---

## 2. เทคโนโลยี

- **Next.js 16.5.1** (App Router, Turbopack, `src/`, เปิด `cacheComponents`)
  - เวอร์ชันนี้ **ต่างจาก Next.js ที่คุ้นเคย** ทั้ง API และ convention ก่อนเขียนโค้ดให้อ่าน `node_modules/next/dist/docs/` และ `AGENTS.md`
  - ใช้ `proxy.ts` แทน middleware
- React 19, TypeScript, Tailwind CSS 4, shadcn/ui (base-ui)
- Supabase (Postgres + RLS, Auth, Storage) ผ่าน `@supabase/ssr`
- Zod 4: ใช้ `z.guid()` ไม่ใช่ `z.uuid()`
- zustand: ตะกร้าเก็บใน localStorage key `petshop-cart` ตอนนี้เป็น version 3
- react-hook-form, sonner (toast), qrcode (สร้าง QR พร้อมเพย์)

---

## 3. เริ่มต้นบนเครื่อง

```bash
npm install
cp .env.example .env.local   # แล้วใส่ค่าจาก Supabase Dashboard > Project Settings > API
npm run dev                  # http://localhost:3000
```

ตัวแปรใน `.env.local` (ทั้งหมดเป็นค่าสาธารณะ ไม่มี key ลับ):

| ตัวแปร | ใช้ทำอะไร |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL ของโปรเจกต์ Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key ของ Supabase |
| `NEXT_PUBLIC_SITE_URL` | (ไม่บังคับ) โดเมนจริง ถ้าไม่ใส่ บน Vercel จะใช้ลิงก์ `.vercel.app` |

**ตั้งฐานข้อมูลใหม่ตั้งแต่ศูนย์:** รันไฟล์ใน `supabase/migrations/` **ตามลำดับชื่อไฟล์** ใน Supabase SQL Editor (หรือ `npm run db:reset` ถ้าใช้ Supabase local) แล้วรัน `supabase/seed.sql` ถ้าต้องการข้อมูลตัวอย่าง

**ตั้งแอดมินคนแรก:** สมัครสมาชิกบนเว็บก่อน แล้วรันคำสั่งนี้ใน SQL Editor (ระบบห้ามเปลี่ยน role จากหน้าเว็บ ยอมเฉพาะจาก SQL Editor):

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = '<อีเมลของแอดมิน>');
```

จากนั้นเข้า **แอดมิน > ตั้งค่า** แล้วใส่เลขพร้อมเพย์และชื่อบัญชีที่รับเงิน

---

## 4. การ deploy

- **push ขึ้น `main` = deploy production ทันที** (Vercel ต่อกับ GitHub ไว้แล้ว)
- ตั้ง env บน Vercel ที่ Project Settings > Environment Variables
- **ถ้างานมี migration ใหม่ ต้องรัน SQL บน Supabase จริงก่อน แล้วค่อย push** ไม่อย่างนั้นเว็บจริงจะเรียกตารางหรือฟังก์ชันที่ยังไม่มี
- หน้าที่พึ่ง SQL ใหม่ควรแสดงข้อความ "ยังไม่พร้อม" แทนการพัง (ดูตัวอย่างใน `src/app/admin/complaints/page.tsx`)
- ดูสถานะ deploy ได้ด้วย `npx vercel ls petshop2`

---

## 5. โครงสร้างโฟลเดอร์

```
src/
  app/                  หน้าเว็บ (App Router)
    page.tsx            หน้าแรก: แคตตาล็อก + ค้นหา/กรอง
    products/[slug]     หน้าสินค้า
    shops/[slug]        หน้าร้าน
    cart, checkout      ตะกร้า, ชำระเงิน (checkout/pay = หน้า QR + แนบสลิป)
    account/...         บัญชีลูกค้า: โปรไฟล์, คำสั่งซื้อ, แจ้งเตือน, แจ้งปัญหา
    sell                สมัครเปิดร้าน
    seller/...          หลังร้าน: ภาพรวม, คำสั่งซื้อ, สินค้า, โค้ดส่วนลด, ร้องเรียน, ตั้งค่า
    admin/...           แอดมิน: ภาพรวม, ตรวจสลิป, สินค้า, ร้าน, คำสั่งซื้อ, โอนเงิน, ร้องเรียน, ตั้งค่า
    terms, privacy, refund-policy, seller-agreement   หน้านโยบาย
  components/           แยกตามส่วน: shop, account, seller, admin, reports, complaints, notifications, legal, ui
  lib/                  logic และ data access
    supabase/           client ฝั่ง server/browser และ proxy (updateSession)
    validations/        Zod schema ของฟอร์ม
    catalog.ts, catalog-filters.ts   ดึงสินค้า + ตัวกรอง
    reports.ts          คำนวณรายงาน/แดชบอร์ด
    discounts.ts, complaints.ts, notifications.ts, orders.ts, reviews.ts ...
    legal.ts            ข้อมูลผู้ให้บริการที่หน้านโยบายใช้ (ยังต้องกรอก ดูหัวข้อ 9)
  stores/cart.ts        ตะกร้า (zustand)
proxy.ts                กันหน้าที่ต้องล็อกอิน (/account, /checkout, /admin, /sell, /seller)
supabase/
  migrations/           SQL ทั้งหมดของฐานข้อมูล
  seed.sql              ข้อมูลตัวอย่าง
```

---

## 6. ระบบหลักและการตัดสินใจที่ทำไปแล้ว

### การชำระเงิน
- ใช้ **PromptPay QR + แนบสลิป และแอดมินตรวจเอง** **ไม่ใช้ Stripe** (ตัดสินใจแล้ว)
- ลูกค้าสั่งซื้อ ระบบจองสต็อกไว้ ลูกค้าจ่ายตาม QR แล้วแนบสลิป จากนั้นแอดมินตรวจที่ **แอดมิน > ตรวจสลิป**
- คำสั่งซื้อที่ยังไม่จ่ายจะจองสต็อกไว้ **30 นาที** ถ้าแนบสลิปแล้ว การจองจะไม่หมดอายุระหว่างรอตรวจ เมื่อเลยเวลาไปอีก 30 นาที `release_expired_checkouts()` จะยกเลิกคำสั่งซื้อและคืนสต็อก ฟังก์ชันนี้ถูกเรียกตอนมีคนเริ่ม checkout ไม่มี cron
- ถ้าแอดมินปฏิเสธสลิป ลูกค้าได้เวลาอีก 30 นาทีเพื่อแนบสลิปใหม่
- ตะกร้าที่มีหลายร้านแตกเป็นหลายคำสั่งซื้อ (ร้านละ 1 คำสั่งซื้อ) แต่จ่ายเป็นยอดรวมก้อนเดียว

### สถานะคำสั่งซื้อ
`pending` (รอจ่าย) → `paid` → `shipped` → `completed`
- สัตว์เลี้ยงใช้ `reserved` (จองไว้ จ่ายหรือรับที่ร้าน)
- ยกเลิกได้เป็น `cancelled` หรือคืนเงินเป็น `refunded` ระบบคืนสต็อกให้อัตโนมัติ (`restock_order_items`)

### เงินของร้าน
- แพลตฟอร์มรับเงินทั้งหมด แล้ว **โอนให้ร้านเองด้วยมือ** ที่ **แอดมิน > โอนเงินให้ร้าน**
- ร้านจะได้เงินหลังคำสั่งซื้อ `completed` ครบ **7 วัน** (ช่วงให้ลูกค้าแจ้งปัญหา)
- **ยังไม่เก็บค่าธรรมเนียม** (ตัดสินใจแล้ว)

### ร้านค้า
- ร้านเปิดได้หลังแอดมินอนุมัติ และร้านต้องยอมรับสัญญาผู้ขาย (version อยู่ใน `src/lib/legal.ts`)
- **ขายสัตว์ได้เฉพาะร้านที่แอดมินอนุมัติใบอนุญาตค้าสัตว์แล้ว** ร้านที่ยังไม่ได้อนุมัติขายได้แค่อุปกรณ์
- เอกสารใบอนุญาตเก็บใน bucket `shop-documents` (private)

### ฟีเจอร์ที่ทำล่าสุด (ทำทีละอย่าง ทุกอย่างขึ้นเว็บจริงแล้ว)

| ฟีเจอร์ | ทำงานอย่างไร | โค้ดหลัก |
|---|---|---|
| ค้นหาและกรอง | ตัวกรองอยู่ใน URL (ประเภท, หมวด, ราคา, จังหวัด, มีของ, เรียงลำดับ) | `lib/catalog-filters.ts`, `components/shop/catalog-toolbar.tsx` |
| แจ้งเมื่อของกลับมามี | ลูกค้ากดรอ เมื่อสต็อกเปลี่ยนจาก 0 เป็นมากกว่า 0 trigger จะสร้างแจ้งเตือนในเว็บ (กระดิ่งด้านบน) **ยังไม่มีอีเมลหรือ LINE** | migration `..090000`, `components/notifications/` |
| ตัวเลือกสินค้า | ใช้กับอุปกรณ์เท่านั้น (ไม่เกิน 30 ตัวเลือก) เมื่อมีตัวเลือก สต็อกสินค้า = ผลรวม และราคา = ราคาต่ำสุด ("เริ่ม ฿...") | migration `..100000`, `components/admin/variant-manager.tsx` |
| โค้ดส่วนลด | ร้านสร้างเอง แบบ % หรือบาท ตั้งยอดขั้นต่ำ, เพดาน, จำนวนครั้ง, ใช้ได้ครั้งเดียวต่อคน และช่วงวันได้ ลดเฉพาะอุปกรณ์ของร้านนั้น | migration `..110000`, `app/seller/discounts/` |
| รายงานและแดชบอร์ด | ช่วง 7/30/90 วัน, ยอดขาย, จำนวนออเดอร์, กราฟรายวัน, สินค้าและร้านขายดี ไม่มี SQL ใหม่ คำนวณใน `lib/reports.ts` | `components/reports/` |
| ร้องเรียน/แจ้งปัญหา | ลูกค้าเปิดเรื่อง (ผูกกับคำสั่งซื้อได้) และคุยเป็น thread ร้านที่เกี่ยวข้องตอบได้ **แอดมินเท่านั้นเปลี่ยนสถานะ** ทุกฝ่ายได้แจ้งเตือนในเว็บ | migration `..120000`, `components/complaints/` |

---

## 7. ฐานข้อมูล

### หลักที่ใช้ทั้งโปรเจกต์
- **ทุกตารางเปิด RLS** ตรวจสิทธิ์ด้วยฟังก์ชันกลาง `is_admin()`, `can_manage_shop(shop)`, `can_manage_product(product)`, `shop_sells(...)`
- **ข้อมูลสำคัญเขียนผ่านฟังก์ชัน (RPC) เท่านั้น** เช่น `place_order`, `update_order_status`, `open_complaint`, `reply_complaint`, `set_complaint_status`, `subscribe_stock_alert` และ revoke insert/update ตรงของ role `authenticated`
- คอลัมน์ที่ห้ามผู้ใช้แก้ใช้ column-level grant เช่น `discount_codes.used_count`
- ข้อมูลภายในร้านอ่านผ่าน `my_shop()` / `managed_shops()`
- ตอน update ผ่าน PostgREST ให้ใช้ `{ count: "exact" }` แล้วเช็ก `count` เพราะ RLS ทำให้ update 0 แถวโดยไม่ error

### ลำดับ migrations

| ไฟล์ | เนื้อหา |
|---|---|
| `20261210000000_init_petshop` | ตารางหลัก: profiles, categories, products, orders, order_items, bucket `product-images` |
| `..010000_checkout` | การสั่งซื้อและจองสต็อก |
| `..020000_marketplace` | ร้านค้า, ใบอนุญาต, bucket `shop-documents` |
| `..030000_role_change_from_sql_editor` | ยอมให้ตั้ง role จาก SQL Editor (ใช้ตั้งแอดมินคนแรก) |
| `..040000_promptpay_slips` | สลิปพร้อมเพย์, bucket `payment-slips` |
| `..050000_reviews` | รีวิวสินค้า |
| `..060000_seller_agreement` | สัญญาผู้ขาย |
| `..070000_security_hardening` | จำกัดขนาดและชนิดไฟล์ และปิดช่องโหว่ต่าง ๆ |
| `..080000_payout_hold_and_privacy` | ถือเงิน 7 วันก่อนโอน, ซ่อนข้อมูลภายในร้าน |
| `..090000_stock_alerts_notifications` | ตาราง notifications และแจ้งเมื่อของกลับมามี |
| `..100000_product_variants` | ตัวเลือกสินค้า |
| `..110000_discount_codes` | โค้ดส่วนลด (`place_order` มีพารามิเตอร์ที่ 5 `p_discount_code`) |
| `..120000_complaints` | ระบบร้องเรียน |

### ข้อควรระวังตอนแก้ SQL
- `create or replace function` เก็บ grant เดิมไว้ แต่ **ถ้าเปลี่ยนพารามิเตอร์ (signature) ต้อง `drop` แล้ว grant ใหม่** ไม่อย่างนั้นจะได้ฟังก์ชันซ้ำสองตัว
- `place_order`, `update_order_status` และ `release_checkout_now` ถูกเขียนทับหลายรอบ **ตัวล่าสุดอยู่ใน migration ที่ใหม่สุด** ถ้าจะแก้ ให้คัดลอกจากไฟล์ล่าสุด
- ทำ migration ใหม่เป็นไฟล์ใหม่เสมอ ห้ามแก้ไฟล์ที่รันบนเว็บจริงไปแล้ว

---

## 8. ข้อควรระวังฝั่ง Next.js (เวอร์ชันนี้)

- Server Component ที่อ่าน `Date.now()` หรือ `new Date()` ต้องเรียก `await io()` (จาก `next/cache`) ก่อน
- หลัง Server Action ใช้ `refresh()` เพื่อโหลดหน้าใหม่ หลังแก้สินค้าใช้ `updateTag("products")` (แคตตาล็อกใช้ `"use cache"` + `cacheTag`)
- **ไฟล์ที่ import `@/lib/supabase/server` ห้ามถูก import จาก client component** ถ้า client ต้องใช้ type หรือ label ให้แยกไฟล์ (ตัวอย่าง: `lib/complaint-labels.ts` แยกออกจาก `lib/complaints.ts`)
- เพิ่ม route ใหม่ที่มี `[id]` แล้ว tsc ฟ้อง `PageProps` ให้รัน `npx next typegen` ก่อน
- `next dev` จะเขียนบล็อกข้อความลงใน `AGENTS.md` เองเป็นปกติ commit ไปพร้อมงานได้เลย

---

## 9. งานที่ยังค้าง

### ต้องทำก่อนเปิดใช้จริง
- [ ] กรอกข้อความใน `[...]` ทั้งหมดใน `src/lib/legal.ts` (ชื่อผู้ให้บริการ, ที่อยู่, อีเมล, เบอร์โทร)
- [ ] ใส่เลขทะเบียนใบอนุญาตประกอบกิจการค้าสัตว์ที่ footer (`src/app/layout.tsx`)
- [ ] ใส่บัญชีรับเงิน, เบอร์โทร และจังหวัดของร้าน PetShop
- [ ] ให้ทนายตรวจหน้านโยบายทั้งหมด (terms, privacy, refund-policy, seller-agreement)

### เลื่อนไว้ก่อน หรือทำต่อได้
- แจ้งเตือนผ่าน LINE หรืออีเมล (ตอนนี้แจ้งในเว็บอย่างเดียว ตัดสินใจเลื่อนไว้)
- แนบรูปในเรื่องร้องเรียน
- ย้ายการคำนวณรายงานไปทำใน SQL เมื่อคำสั่งซื้อเยอะขึ้น (ตอนนี้ดึงได้สูงสุด 5,000 ออเดอร์ต่อช่วง และขึ้นเตือนเมื่อเกิน)

### ยังไม่ได้ทดสอบบนเว็บจริง
- แดชบอร์ดเมื่อมียอดขายจริง (ตอนนี้ยังไม่มีข้อมูล)
- โค้ดส่วนลดกับตะกร้าที่มีหลายร้าน (ทดสอบในชั้น SQL แล้ว)
- ร้านตอบเรื่องร้องเรียน (ทดสอบในชั้น SQL แล้ว แต่บัญชีทดสอบเป็นทั้งร้านและลูกค้า)

---

## 10. ก่อน push ทุกครั้ง

```bash
npm run typecheck
npm run lint
npm run build
```

ชุดทดสอบ SQL ที่ใช้ระหว่างพัฒนา (PGlite, 213 เคส) **ไม่ได้อยู่ใน repo** ถ้าแก้ SQL ให้ทดสอบบน Supabase branch หรือ local (`supabase start`) ก่อนรันบนเว็บจริง
