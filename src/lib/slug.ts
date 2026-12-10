/** Turns a name into a URL slug. Thai-only names have no Latin letters, so they get a random one. */
export function slugify(name: string) {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return base || `item-${Math.random().toString(36).slice(2, 8)}`;
}
