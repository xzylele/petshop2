import Link from "next/link";
import { notFound } from "next/navigation";
import { ReplyForm } from "@/components/complaints/reply-form";
import { ComplaintStatusBadge } from "@/components/complaints/status-badge";
import { StatusActions } from "@/components/complaints/status-actions";
import { getComplaint, shortId, TOPICS, type ComplaintMessage } from "@/lib/complaints";
import { cn } from "@/lib/utils";

type Viewer = "customer" | "shop" | "admin";

const when = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

/** One complaint and its thread, seen by the customer, the shop or an admin. RLS hides it from anyone else. */
export async function ComplaintDetail({ id, viewer, orderHref }: { id: string; viewer: Viewer; orderHref?: (orderId: string) => string }) {
  const data = await getComplaint(id);
  if (!data) notFound();
  const { complaint: c, messages } = data;
  const shopName = c.shops?.name ?? "ร้านค้า";

  const who = (m: ComplaintMessage) =>
    m.author_role === "customer"
      ? viewer === "customer" ? "คุณ" : "ลูกค้า"
      : m.author_role === "shop"
        ? viewer === "shop" ? `คุณ (ร้าน ${shopName})` : `ร้าน ${shopName}`
        : "ทีมงาน PetShop";
  const mine = (m: ComplaintMessage) => m.author_role === viewer;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <section aria-labelledby="thread-title" className="space-y-4">
        <h1 id="thread-title" className="text-2xl font-bold">{c.subject}</h1>
        <ol className="space-y-3">
          {messages.map((m) => (
            <li
              key={m.id}
              className={cn(
                "max-w-[85%] rounded-xl border p-4",
                mine(m) ? "ml-auto bg-secondary" : m.author_role === "admin" ? "border-primary/40 bg-card" : "bg-card",
              )}
            >
              <p className="mb-1 text-xs font-semibold text-secondary-foreground">
                {who(m)} · <span className="font-normal text-muted-foreground">{when(m.created_at)}</span>
              </p>
              <p className="text-[15px] whitespace-pre-wrap">{m.body}</p>
            </li>
          ))}
        </ol>
        {c.status === "closed" ? (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            เรื่องนี้ปิดแล้ว{viewer === "customer" && <> หากยังมีปัญหา <Link href="/account/complaints/new" className="underline">แจ้งเรื่องใหม่</Link></>}
          </p>
        ) : (
          <ReplyForm
            id={c.id}
            placeholder={viewer === "customer" ? "เพิ่มรายละเอียด หรือตอบกลับทีมงาน" : viewer === "shop" ? "ชี้แจงหรือแจ้งวิธีแก้ไขให้ลูกค้า" : "ตอบลูกค้าในนามทีมงาน"}
          />
        )}
      </section>

      <aside className="h-fit space-y-4 rounded-xl border bg-card p-5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">สถานะ</span>
          <ComplaintStatusBadge status={c.status} />
        </div>
        <dl className="space-y-2">
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">เลขเรื่อง</dt><dd className="font-mono">{shortId(c.id)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">หัวข้อ</dt><dd className="text-right">{TOPICS[c.topic]}</dd></div>
          {c.shops && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">ร้าน</dt><dd className="text-right">{c.shops.name}</dd></div>}
          {c.order_id && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">คำสั่งซื้อ</dt>
              <dd className="font-mono">
                {orderHref ? <Link href={orderHref(c.order_id)} className="underline">{shortId(c.order_id)}</Link> : shortId(c.order_id)}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">แจ้งเมื่อ</dt><dd className="text-right">{when(c.created_at)}</dd></div>
        </dl>
        {viewer === "admin" && (
          <div className="space-y-2 border-t pt-4">
            <p className="font-medium">เปลี่ยนสถานะ</p>
            <StatusActions id={c.id} status={c.status} />
            <p className="text-xs text-muted-foreground">ลูกค้าและร้านจะได้รับแจ้งเตือน</p>
          </div>
        )}
        {viewer === "shop" && <p className="border-t pt-4 text-xs text-muted-foreground">ทีมงาน PetShop เป็นผู้เปลี่ยนสถานะเรื่อง ร้านตอบกลับลูกค้าได้ในช่องด้านซ้าย</p>}
        {viewer === "customer" && <p className="border-t pt-4 text-xs text-muted-foreground">ทีมงานจะตอบกลับภายใน 1-2 วันทำการ และแจ้งเตือนที่กระดิ่งด้านบน</p>}
      </aside>
    </div>
  );
}
