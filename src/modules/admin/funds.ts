import type { GiftPurpose, GiftType } from "@/generated/prisma/client";

/**
 * The fund a gift belongs to. Gifts of any amount are Zakat or Sadaqah;
 * fixed-price gifts are their own funds. Gifts made before donors chose
 * Zakat or Sadaqah have neither, so they are "UNMARKED".
 */
export const FUNDS = [
  "ZAKAT",
  "SADAQAH",
  "FITR",
  "FIDYA",
  "KAFFARAH",
  "UNMARKED",
] as const;
export type Fund = (typeof FUNDS)[number];

export const FUND_LABELS: Record<Fund, string> = {
  ZAKAT: "Zakat",
  SADAQAH: "Sadaqah",
  FITR: "Zakat al-Fitr",
  FIDYA: "Fidya",
  KAFFARAH: "Kaffarah",
  UNMARKED: "Not marked",
};

export function fundOf(gift: {
  purpose: GiftPurpose | null;
  giftType: GiftType | null;
}): Fund {
  if (gift.giftType === "FITR") return "FITR";
  if (gift.giftType === "FIDYA") return "FIDYA";
  if (gift.giftType) return "KAFFARAH";
  return gift.purpose ?? "UNMARKED";
}
