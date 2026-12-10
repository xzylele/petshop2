"use client";

import { useRouter } from "next/navigation";

/**
 * Submits the catalog filters as a clean URL: empty fields are left out,
 * so the address stays short and shareable (no "min=&max=").
 */
export function FilterForm({ children, className }: { children: React.ReactNode; className?: string }) {
  const router = useRouter();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(e.currentTarget)) {
      if (typeof value === "string" && value.trim() !== "") params.set(key, value.trim());
    }
    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  }

  return (
    <form action="/" method="get" onSubmit={onSubmit} className={className}>
      {children}
    </form>
  );
}
