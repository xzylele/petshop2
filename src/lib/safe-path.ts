/**
 * Only same-site paths are allowed after sign-in. Browsers read "/\evil.com"
 * as "//evil.com", so backslashes and control characters are refused too.
 */
export function safePath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) return "/";
  return next;
}
