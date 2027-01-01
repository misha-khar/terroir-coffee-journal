/**
 * Returns a safe, same-origin relative redirect target, or '/dashboard' if the
 * candidate is unsafe. Rejects absolute URLs, protocol-relative ('//host') and
 * backslash-smuggled ('/\\host') paths that browsers normalise to another origin.
 */
export function safeNextPath(raw: FormDataEntryValue | null | undefined): string {
  const next = typeof raw === 'string' ? raw : '';
  if (!next.startsWith('/')) return '/dashboard';
  if (next.startsWith('//') || next.startsWith('/\\')) return '/dashboard';
  if (/[\x00-\x1f]/.test(next)) return '/dashboard';
  return next;
}
