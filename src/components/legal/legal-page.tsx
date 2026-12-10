import Link from "next/link";
import { LEGAL, POLICY_LINKS } from "@/lib/legal";

export type LegalSection = { id: string; title: string; body: React.ReactNode };

/** Shared layout for the policy pages: title, date, contents, numbered sections. */
export function LegalPage({ title, intro, sections, current }: { title: string; intro: React.ReactNode; sections: LegalSection[]; current: string }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[220px_1fr]">
      <nav aria-label="นโยบายอื่น" className="order-last space-y-1 text-sm lg:order-first lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 font-semibold text-foreground">นโยบายของ {LEGAL.platform}</p>
        {POLICY_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.href === current ? "page" : undefined}
            className="block rounded-lg px-3 py-2 text-secondary-foreground hover:bg-secondary aria-[current=page]:bg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
          >
            {l.label}
          </Link>
        ))}
      </nav>

      <article className="space-y-8">
        <header className="space-y-3">
          <h1 className="text-4xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground">มีผลตั้งแต่ {LEGAL.updated}</p>
          <div className="max-w-prose text-[15px] leading-relaxed text-secondary-foreground">{intro}</div>
        </header>

        <ol className="space-y-1 rounded-xl border bg-card p-5 text-sm" aria-label="สารบัญ">
          {sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-secondary-foreground hover:underline">
                {i + 1}. {s.title}
              </a>
            </li>
          ))}
        </ol>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="max-w-prose scroll-mt-24 space-y-3">
            <h2 className="text-xl font-bold">
              {i + 1}. {s.title}
            </h2>
            <div className="space-y-3 text-[15px] leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">{s.body}</div>
          </section>
        ))}

        <section className="max-w-prose rounded-xl border bg-card p-5 text-sm">
          <h2 className="mb-2 font-bold">ติดต่อเรา</h2>
          <p>{LEGAL.operator}</p>
          <p>{LEGAL.address}</p>
          <p>อีเมล {LEGAL.email} · โทร {LEGAL.phone}</p>
        </section>
      </article>
    </div>
  );
}
