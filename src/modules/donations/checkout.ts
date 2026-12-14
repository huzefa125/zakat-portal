import { z } from "zod";
import { db } from "@/lib/db";
import { toLocale, translatorFor } from "@/lib/translate";
import { getSettings } from "@/lib/settings";
import { routing } from "@/i18n/routing";
import { ZAKAT_CATEGORIES } from "@/modules/campaigns/categories";
import { coverFeeCents } from "./fees";
import type { PaymentGateway } from "./stripe";

export const checkoutSchema = z.object({
  checkoutId: z.uuid(),
  campaignSlug: z.string().max(100).nullish(),
  /** A general gift's chosen category; a campaign gift takes the campaign's. */
  category: z.enum(ZAKAT_CATEGORIES).nullish(),
  amountCents: z.int().positive(),
  coverFee: z.boolean(),
  language: z.enum(routing.locales),
  /** Required for guests; ignored for logged-in donors. */
  name: z.string().trim().min(1).max(120).optional(),
  email: z.email().max(254).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type CheckoutError =
  | "AMOUNT_OUT_OF_RANGE"
  | "DETAILS_REQUIRED"
  | "LOGIN_REQUIRED"
  | "CAMPAIGN_NOT_FOUND"
  | "CHECKOUT_CONFLICT";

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
  const { amountCents } = input;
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

  const feeCoveredCents = input.coverFee
    ? coverFeeCents(amountCents, settings.feePercentBps, settings.feeFixedCents)
    : 0;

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
        isGuest: !donor,
        language: input.language,
        category,
      },
    });
  });

  const totalCents = donation.amountCents + donation.feeCoveredCents;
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
        name: titles?.[donation.language] || titles?.en || t("general"),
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
      cancelUrl: `${site}${back}?amount=${donation.amountCents / 100}`,
      expiresAt: new Date(donation.createdAt.getTime() + PAGE_LIFETIME_MS),
    });
    await db().donation.update({
      where: { id: donation.id },
      data: { stripeCheckoutSessionId: page.id },
    });
    url = page.url;
  }

  return { donationId: donation.id, url, totalCents, feeCoveredCents };
}
