import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { LEGAL_UPDATED, legalContent } from "@/content/legal";

/** The Privacy Policy or the Terms of Use, in the reader's language. */
export async function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations("Legal");
  const { title, intro, sections } = legalContent(locale)[doc];
  const updated = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(LEGAL_UPDATED));

  return (
    <main>
      <PageHeader
        title={title}
        intro={t("updated", { date: updated })}
        image="promise-secure"
      />
      <article className="container-page max-w-3xl pt-10 pb-20">
        <p className="text-lg text-black/70">{intro}</p>
        {sections.map((section, index) => (
          <section key={section.heading} className="mt-10">
            <h2 className="text-2xl">
              {index + 1}. {section.heading}
            </h2>
            {section.body.map((block, i) =>
              typeof block === "string" ? (
                <p key={i} className="mt-3 leading-relaxed text-black/75">
                  {block}
                </p>
              ) : (
                <ul
                  key={i}
                  className="mt-3 flex list-disc flex-col gap-2 ps-6 leading-relaxed text-black/75"
                >
                  {block.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
        <p className="mt-12 border-t border-black/10 pt-6 text-sm text-black/60">
          {t("questions")}{" "}
          <Link href="/contact" className="text-forest underline">
            {t("contact")}
          </Link>
        </p>
      </article>
    </main>
  );
}

export async function legalTitle(doc: "privacy" | "terms") {
  const locale = (await getLocale()) as AppLocale;
  const meta = await getTranslations("Meta");
  return `${legalContent(locale)[doc].title} | ${meta("title")}`;
}
