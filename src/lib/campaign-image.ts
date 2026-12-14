/**
 * Photos a campaign can use without uploading one. An uploaded photo's
 * Cloudinary URL goes in `imageId` instead.
 */
export const campaignPhotos = [
  { src: "/images/girl-gift.jpg", label: "Girl with a gift" },
  { src: "/images/meal.jpg", label: "Shared meal" },
  { src: "/images/kids-play.jpg", label: "Children playing" },
  { src: "/images/children.jpg", label: "Group of children" },
  { src: "/images/mosque.jpg", label: "Mosque" },
  { src: "/images/hero-mosque.jpg", label: "Mosque at dusk" },
] as const;

const known = new Set<string>(campaignPhotos.map((p) => p.src));

/** True for a photo from the list above. */
export const isCampaignPhoto = (src: string) => known.has(src);

const fallbacks = campaignPhotos.slice(0, 3);

/** A photo uploaded to Cloudinary (only saved after a server-side check). */
export const isUploadedPhoto = (src: string) =>
  src.startsWith("https://res.cloudinary.com/");

/** The campaign's chosen photo, or the same stand-in every time. */
export function campaignImage(slug: string, imageId?: string | null) {
  if (imageId && (known.has(imageId) || isUploadedPhoto(imageId)))
    return imageId;
  const sum = [...slug].reduce((total, c) => total + c.charCodeAt(0), 0);
  return fallbacks[sum % fallbacks.length].src;
}
