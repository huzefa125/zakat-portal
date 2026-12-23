/** A search box's ?q= value, trimmed and capped, or null when empty. */
export function searchText(raw: string | string[] | undefined) {
  const text = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  return text || null;
}
