import { z } from "zod";
import { db } from "@/lib/db";
import { toLocale, translatorFor } from "@/lib/translate";
import { getSettings } from "@/lib/settings";
import { routing } from "@/i18n/routing";
import { ZAKAT_CATEGORIES } from "@/modules/campaigns/categories";
import { feesFrom, grossUp, type FeeRates } from "./fees";
import {
  GIFT_PURPOSES,
  GIFT_TYPES,
  giftCents,
  giftTypeSlug,
  MAX_GIFT_QUANTITY,
  purposeSlug,
  type GiftPrices,
} from "./gift-types";
import type { PaymentGateway } from "./stripe";

export const checkoutSchema = z
  .object({
    checkoutId: z.uuid(),
    campaignSlug: z.string().max(100).nullish(),
    /** A general gift's chosen category; a campaign gift takes the campaign's. */
    category: z.enum(ZAKAT_CATEGORIES).nullish(),
    /**
     * What the donor pays. For a fixed-price gift, the price before fees,
     * checked against the current prices so nobody pays a stale amount.
     */
    amountCents: z.int().positive(),
    /** Zakat al-Fitr, Fidya or Kaffarah, with how many it covers. */
    giftType: z.enum(GIFT_TYPES).nullish(),
    giftQuantity: z.int().min(1).max(MAX_GIFT_QUANTITY).nullish(),
    /** Zakat or Sadaqah, for a gift of any amount. */
    purpose: z.enum(GIFT_PURPOSES).nullish(),
    language: z.enum(routing.locales),
    /** Required for guests; ignored for logged-in donors. */
    name: z.string().trim().min(1).max(120).optional(),
    email: z.email().max(254).optional(),
  })
  // A fixed-price gift goes to the general fund, never to a campaign.
  .refine((input) =>
    input.giftType
      ? Boolean(input.giftQuantity) &&
        !input.campaignSlug &&
        !input.category &&
        !input.purpose
      : !input.giftQuantity,
  )
  // The eight categories are for Zakat; Sadaqah goes to the general fund.
  .refine((input) => !(input.purpose === "SADAQAH" && input.category));

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type CheckoutError =
  | "AMOUNT_OUT_OF_RANGE"
  | "DETAILS_REQUIRED"
  | "LOGIN_REQUIRED"
  | "CAMPAIGN_NOT_FOUND"
  | "CHECKOUT_CONFLICT"
  /** A fixed price changed after the page loaded. */
  | "PRICE_CHANGED";

export class CheckoutRejected extends Error {
  constructor(public readonly code: CheckoutError) {
    super(code);
  }
}

/** A logged-in donor whose email address is verified. */
export type SignedInDonor = { userId: string; email: string; name: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_LIFETIME_MS = 60 * 60 * 1000;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function startCheckout(
  input: CheckoutInput,
  donor: SignedInDonor | null,
  gateway: PaymentGateway,
) {
  const settings = await getSettings();
  const rates: FeeRates = {
    percentBps: settings.feePercentBps,
    fixedCents: settings.feeFixedCents,
    platformBps: settings.platformFeeBps,
  };
  const { amountCents } = input;
  const giftType = input.giftType ?? null;
  const giftQuantity = input.giftQuantity ?? null;
  const purpose = giftType ? null : (input.purpose ?? null);
  if (giftType && giftQuantity) {
    const prices: GiftPrices = settings;
    if (giftCents(giftType, giftQuantity, prices) !== amountCents) {
      throw new CheckoutRejected("PRICE_CHANGED");
    }
  }
  if (
    amountCents < settings.minDonationCents ||
    amountCents > settings.maxDonationCents
  ) {
    throw new CheckoutRejected("AMOUNT_OUT_OF_RANGE");
  }

  const email = donor ? donor.email : input.email;
  const name = donor ? donor.name : input.name;
  if (!email || !name) throw new CheckoutRejected("DETAILS_REQUIRED");
  const address = normalizeEmail(email);

  // Fees come out of an ordinary gift. A fixed-price gift has them added on
  // top, so the full price reaches the cause.
  const totalCents = giftType ? grossUp(amountCents, rates) : amountCents;
  const feeCoveredCents = totalCents - amountCents;
  const { stripeFeeCents, platformFeeCents } = feesFrom(totalCents, rates);

  const donation = await db().$transaction(async (tx) => {
    // One checkout at a time per email, so parallel requests cannot each
    // pass the 24-hour check before any of them is recorded.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${address}))`;

    const campaign = input.campaignSlug
      ? await tx.campaign.findFirst({
          where: {
            slug: input.campaignSlug,
            isActive: true,
            // An organization's campaign only while it is approved.
            OR: [
              { organizationId: null },
              { organization: { status: "APPROVED" } },
            ],
          },
        })
      : null;
    if (input.campaignSlug && !campaign) {
      throw new CheckoutRejected("CAMPAIGN_NOT_FOUND");
    }
    const category = campaign ? campaign.category : (input.category ?? null);

    const existing = await tx.donation.findUnique({
      where: { checkoutId: input.checkoutId },
      include: { donor: true },
    });
    if (existing) {
      const same =
        existing.status === "PENDING" &&
        existing.donor.email === address &&
        existing.amountCents === amountCents &&
        existing.feeCoveredCents === feeCoveredCents &&
        existing.campaignId === (campaign?.id ?? null) &&
        existing.category === category &&
        existing.giftType === giftType &&
        existing.giftQuantity === giftQuantity &&
        existing.purpose === purpose &&
        existing.isGuest === !donor;
      if (!same) throw new CheckoutRejected("CHECKOUT_CONFLICT");
      return existing;
    }

    // A guest typing someone else's email must not rename that donor.
    const record = await tx.donor.upsert({
      where: { email: address },
      create: { email: address, name, language: input.language },
      update: donor
        ? {
            userId: donor.userId,
            emailVerifiedAt: new Date(),
            language: input.language,
          }
        : {},
    });

    if (!donor) {
      const recent = await tx.donation.aggregate({
        _sum: { amountCents: true },
        where: {
          donorId: record.id,
          isGuest: true,
          status: { not: "FAILED" },
          createdAt: { gt: new Date(Date.now() - DAY_MS) },
        },
      });
      const total = (recent._sum.amountCents ?? 0) + amountCents;
      if (total > settings.guestThresholdCents) {
        throw new CheckoutRejected("LOGIN_REQUIRED");
      }
    }

    return tx.donation.create({
      data: {
        donorId: record.id,
        donorName: name,
        campaignId: campaign?.id,
        checkoutId: input.checkoutId,
        amountCents,
        feeCoveredCents,
        stripeFeeCents,
        platformFeeCents,
        giftType,
        giftQuantity,
        purpose,
        isGuest: !donor,
        language: input.language,
        category,
      },
    });
  });

  const charged = donation.amountCents + donation.feeCoveredCents;
  let url: string;
  if (donation.stripeCheckoutSessionId) {
    const open = await gateway.pageUrl(donation.stripeCheckoutSessionId);
    if (!open) throw new CheckoutRejected("CHECKOUT_CONFLICT");
    url = open;
  } else {
    const t = await translatorFor(toLocale(donation.language), "Receipt");
    const campaign = donation.campaignId
      ? await db().campaign.findUnique({ where: { id: donation.campaignId } })
      : null;
    const titles = campaign?.title as Record<string, string> | undefined;
    const lines = [
      {
        name:
          donation.giftType && donation.giftQuantity
            ? t(`giftType.${donation.giftType}`, {
                count: donation.giftQuantity,
              })
            : titles?.[donation.language] ||
              titles?.en ||
              (donation.purpose
                ? t(`purpose.${donation.purpose}`)
                : t("general")),
        amountCents: donation.amountCents,
      },
    ];
    if (donation.feeCoveredCents) {
      lines.push({ name: t("fee"), amountCents: donation.feeCoveredCents });
    }
    const site = process.env.SITE_URL || "http://localhost:3000";
    const back = campaign ? `/campaigns/${campaign.slug}` : "/donate";
    const page = await gateway.createPage({
      donationId: donation.id,
      lines,
      email: address,
      language: donation.language,
      successUrl: `${site}/donate/thank-you`,
      cancelUrl:
        donation.giftType && donation.giftQuantity
          ? `${site}/donate?gift=${giftTypeSlug(donation.giftType)}&quantity=${donation.giftQuantity}`
          : `${site}${back}?amount=${donation.amountCents / 100}${donation.purpose ? `&purpose=${purposeSlug(donation.purpose)}` : ""}`,
      expiresAt: new Date(donation.createdAt.getTime() + PAGE_LIFETIME_MS),
    });
    await db().donation.update({
      where: { id: donation.id },
      data: { stripeCheckoutSessionId: page.id },
    });
    url = page.url;
  }

  return {
    donationId: donation.id,
    url,
    totalCents: charged,
    feeCoveredCents: donation.feeCoveredCents,
  };
}
