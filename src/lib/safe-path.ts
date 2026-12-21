/**
 * A "next" value from the URL as a path on this site, or "/". Parsed the way
 * the browser will: it drops tabs and newlines, so "/\t/evil.example" is
 * another site even though it starts with a single slash.
 */
export function safePath(next: string | null, origin: string) {
  if (!next?.startsWith("/")) return "/";
  try {
    const url = new URL(next, origin);
    // A leading "//" left in the path would be read as another site next time.
    if (url.origin !== origin || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
