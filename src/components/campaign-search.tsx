import { Search } from "lucide-react";
import { getTranslations } from "next-intl/server";

/**
 * A search box for a campaign list. It sends ?q= to the same page and keeps
 * the chosen filter (category or type) in a hidden field.
 */
export async function CampaignSearch({
  query,
  keep,
}: {
  query: string | null;
  /** Other search parameters to keep, such as { category: "fuqara" }. */
  keep?: Record<string, string | null>;
}) {
  const t = await getTranslations("Campaigns");
  return (
    <form role="search" className="flex w-full max-w-xl gap-2">
      {Object.entries(keep ?? {}).map(
        ([name, value]) =>
          value && <input key={name} type="hidden" name={name} value={value} />,
      )}
      <div className="relative flex-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-black/40"
        />
        <label htmlFor="campaign-search" className="sr-only">
          {t("searchLabel")}
        </label>
        <input
          id="campaign-search"
          name="q"
          type="search"
          defaultValue={query ?? ""}
          maxLength={100}
          placeholder={t("searchPlaceholder")}
          className="focus:border-emerald-deep focus:ring-emerald-deep/15 h-11 w-full rounded-lg border border-black/10 bg-white ps-10 pe-3 text-sm shadow-sm outline-none focus:ring-4"
        />
      </div>
      <button
        type="submit"
        className="bg-emerald-deep hover:bg-emerald h-11 shrink-0 rounded-lg px-5 text-sm font-medium text-white transition"
      >
        {t("searchButton")}
      </button>
    </form>
  );
}
