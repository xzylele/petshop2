const MESSAGES = {
  env: {
    title: "ยังไม่ได้เชื่อม Supabase",
    body: (
      <>
        คัดลอก <code>.env.example</code> เป็น <code>.env.local</code> แล้วใส่ URL และ key ของโปรเจกต์
      </>
    ),
  },
  migrations: {
    title: "ฐานข้อมูลยังไม่ได้อัปเดตตามโค้ดล่าสุด",
    body: (
      <>
        รันไฟล์ SQL ใหม่ในโฟลเดอร์ <code>supabase/migrations</code> ที่ยังไม่ได้รัน ใน SQL Editor ของ Supabase
        (หรือ <code>npx supabase db push --remote</code>)
      </>
    ),
  },
};

export function SetupNotice({ reason }: { reason: keyof typeof MESSAGES }) {
  const { title, body } = MESSAGES[reason];
  return (
    <div className="rounded-xl border border-dashed border-line bg-card p-6 text-sm text-muted-foreground">
      <p className="font-semibold text-foreground">{title}</p>
      <p className="mt-1">{body}</p>
    </div>
  );
}
