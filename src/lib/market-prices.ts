import { cacheLife } from "next/cache";

/** Grams in one troy ounce, the unit metal prices are quoted in. */
const GRAMS_PER_OUNCE = 31.1034768;

/** Currencies the zakat calculator offers, US dollars first. */
export const CALCULATOR_CURRENCIES = [
  "USD",
  "GBP",
  "EUR",
  "CAD",
  "AUD",
  "INR",
  "PKR",
  "BDT",
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "MYR",
  "IDR",
  "TRY",
  "EGP",
  "NGN",
  "KES",
  "ZAR",
] as const;

export type MarketPrices = {
  /** 24 carat gold, US dollars per gram; null when no source answered. */
  goldUsdPerGram: number | null;
  silverUsdPerGram: number | null;
  /** When the metal prices were quoted (ISO time). */
  metalsAt: string | null;
  metalsSource: { name: string; url: string } | null;
  /** Units of each currency per US dollar. Always has USD. */
  rates: Record<string, number>;
  ratesAt: string | null;
};

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

const positive = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

/** Gold and silver per gram in US dollars, from the first source that answers. */
async function metals(): Promise<
  Pick<
    MarketPrices,
    "goldUsdPerGram" | "silverUsdPerGram" | "metalsAt" | "metalsSource"
  >
> {
  try {
    const [gold, silver] = (await Promise.all([
      getJson("https://api.gold-api.com/price/XAU"),
      getJson("https://api.gold-api.com/price/XAG"),
    ])) as { price?: number; updatedAt?: string }[];
    const goldOz = positive(gold.price);
    const silverOz = positive(silver.price);
    if (goldOz && silverOz) {
      return {
        goldUsdPerGram: goldOz / GRAMS_PER_OUNCE,
        silverUsdPerGram: silverOz / GRAMS_PER_OUNCE,
        metalsAt: gold.updatedAt ?? new Date().toISOString(),
        metalsSource: { name: "Gold API", url: "https://gold-api.com" },
      };
    }
  } catch (error) {
    console.error("Gold API prices failed", error);
  }
  try {
    const spot = (await getJson(
      "https://xaus.com/api/v1/spot?currency=USD&unit=gram",
    )) as { per_gram_usd?: number; silver_usd_oz?: number };
    const gold = positive(spot.per_gram_usd);
    const silverOz = positive(spot.silver_usd_oz);
    if (gold && silverOz) {
      return {
        goldUsdPerGram: gold,
        silverUsdPerGram: silverOz / GRAMS_PER_OUNCE,
        metalsAt: new Date().toISOString(),
        metalsSource: { name: "xaus.com", url: "https://xaus.com" },
      };
    }
  } catch (error) {
    console.error("xaus.com prices failed", error);
  }
  return {
    goldUsdPerGram: null,
    silverUsdPerGram: null,
    metalsAt: null,
    metalsSource: null,
  };
}

/** Exchange rates from US dollars, updated once a day by the source. */
async function rates(): Promise<Pick<MarketPrices, "rates" | "ratesAt">> {
  try {
    const data = (await getJson("https://open.er-api.com/v6/latest/USD")) as {
      result?: string;
      rates?: Record<string, number>;
      time_last_update_unix?: number;
    };
    if (data.result === "success" && data.rates) {
      const picked: Record<string, number> = { USD: 1 };
      for (const code of CALCULATOR_CURRENCIES) {
        const rate = positive(data.rates[code]);
        if (rate) picked[code] = rate;
      }
      return {
        rates: picked,
        ratesAt: data.time_last_update_unix
          ? new Date(data.time_last_update_unix * 1000).toISOString()
          : null,
      };
    }
  } catch (error) {
    console.error("Exchange rates failed", error);
  }
  return { rates: { USD: 1 }, ratesAt: null };
}

/**
 * Today's gold and silver prices and exchange rates for the zakat calculator.
 * Kept for an hour, so the free sources are asked at most once an hour.
 */
export async function marketPrices(): Promise<MarketPrices> {
  "use cache";
  cacheLife("hours");
  const [m, r] = await Promise.all([metals(), rates()]);
  return { ...m, ...r };
}
