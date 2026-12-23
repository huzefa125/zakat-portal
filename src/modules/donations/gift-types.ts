import type { GiftPurpose, GiftType } from "@/generated/prisma/client";

/** A gift of any amount is either Zakat or Sadaqah. */
export const GIFT_PURPOSES = [
  "ZAKAT",
  "SADAQAH",
] as const satisfies readonly GiftPurpose[];

export type { GiftPurpose };

/** How a purpose appears in web addresses, such as /donate?purpose=sadaqah. */
export const purposeSlug = (purpose: GiftPurpose) => purpose.toLowerCase();

export function purposeFromSlug(slug: unknown): GiftPurpose | null {
  return GIFT_PURPOSES.find((p) => purposeSlug(p) === slug) ?? null;
}

/**
 * Fixed-price gifts: Zakat al-Fitr per person, Fidya per missed fast, and
 * Kaffarah per broken fast (feeding 60 people) or oath (feeding 10).
 */
export const GIFT_TYPES = [
  "FITR",
  "FIDYA",
  "KAFFARAH_FAST",
  "KAFFARAH_OATH",
] as const satisfies readonly GiftType[];

export type { GiftType };

/** The most people, fasts or oaths one gift can cover. */
export const MAX_GIFT_QUANTITY = 100;

/** Per-unit prices, set by admins. */
export type GiftPrices = {
  fitrCents: number;
  fidyaCents: number;
  /** One meal; Kaffarah buys 60 (fast) or 10 (oath) of them. */
  kaffarahMealCents: number;
};

export const KAFFARAH_MEALS = { KAFFARAH_FAST: 60, KAFFARAH_OATH: 10 } as const;

export function isGiftType(value: unknown): value is GiftType {
  return GIFT_TYPES.includes(value as GiftType);
}

/** The price of one person, fast or oath. */
export function unitCents(type: GiftType, prices: GiftPrices) {
  switch (type) {
    case "FITR":
      return prices.fitrCents;
    case "FIDYA":
      return prices.fidyaCents;
    default:
      return prices.kaffarahMealCents * KAFFARAH_MEALS[type];
  }
}

/** What reaches the cause for this many people, fasts or oaths. */
export const giftCents = (
  type: GiftType,
  quantity: number,
  prices: GiftPrices,
) => unitCents(type, prices) * quantity;

/** How each type appears in web addresses, such as /donate?gift=fitr. */
const SLUGS: Record<GiftType, string> = {
  FITR: "fitr",
  FIDYA: "fidya",
  KAFFARAH_FAST: "kaffarah-fast",
  KAFFARAH_OATH: "kaffarah-oath",
};

export const giftTypeSlug = (type: GiftType) => SLUGS[type];

export function giftTypeFromSlug(slug: unknown): GiftType | null {
  return GIFT_TYPES.find((type) => SLUGS[type] === slug) ?? null;
}
