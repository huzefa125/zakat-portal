import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { AnimatedWords, wordsDelay } from "./animated-words";

/** Small rounded labels, as a row. */
export function TagPills({ tags }: { tags: string[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {tags.map((tag, index) => (
        <li
          key={tag}
          className={`rounded-none px-3.5 py-1.5 text-xs ${index === 1 ? "bg-lime/70" : "bg-black/[0.05]"}`}
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}

/** A short, centred page heading, so the page's content starts high up. */
export function PageHeader({
  title,
  intro,
  tag,
}: {
  title: string;
  intro?: string;
  /** A small label above the heading. */
  tag?: string;
}) {
  const t = useTranslations("Home.features");
  return (
    <header className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-lime/25 absolute start-1/2 -top-24 -z-10 h-80 w-[44rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
      />
      <div className="container-page flex flex-col items-center gap-4 pt-10 pb-8 text-center sm:pt-14 sm:pb-10">
        {tag && (
          <span className="bg-lime/60 text-forest rounded-none px-4 py-1.5 text-xs font-medium">
            {tag}
          </span>
        )}
        <h1 className="max-w-3xl text-4xl leading-[1.1] sm:text-5xl rtl:leading-normal">
          <AnimatedWords text={title} />
        </h1>
        {intro && (
          <p
            className="hero-rise max-w-lg whitespace-pre-line text-black/60"
            style={{ "--delay": `${wordsDelay(title)}ms` } as CSSProperties}
          >
            {intro}
          </p>
        )}
        <TagPills
          tags={[t("secure.title"), t("receipt.title"), t("languages.title")]}
        />
      </div>
    </header>
  );
}
