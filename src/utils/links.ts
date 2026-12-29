export function webUrl(raw: string): string | undefined {
  // URL parsing can silently remove control characters or repair missing slashes.
  if (/[\p{Cc}\\]/u.test(raw)) return undefined;
  const text = raw.trim();
  if (!/^https?:\/\/[^/?#\s]/i.test(text) || /\s/.test(text)) return undefined;

  try {
    const url = new URL(text);
    if (
      /^https?:\/\/[^/?#]*@/i.test(text) ||
      !url.hostname ||
      url.username ||
      url.password
    )
      return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
