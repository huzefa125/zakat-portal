// Stand-ins until campaigns have their own uploaded images (Phase 2).
const placeholders = [
  "/images/girl-gift.jpg",
  "/images/meal.jpg",
  "/images/kids-play.jpg",
];

/** The same campaign always gets the same picture. */
export function campaignImage(slug: string) {
  const sum = [...slug].reduce((total, c) => total + c.charCodeAt(0), 0);
  return placeholders[sum % placeholders.length];
}
