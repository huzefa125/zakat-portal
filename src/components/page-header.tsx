import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { AnimatedWords, wordsDelay } from "./animated-words";

/** The illustrations in public/images/illustrations, by file name. */
export type Illustration =
  | "calculator"
  | "charity-team"
  | "community"
  | "hero-family"
  | "promise-languages"
  | "promise-quick"
  | "promise-receipt"
  | "promise-secure";

/**
 * The heading of an inner page, in the home page's style: a cream band with
 * a small green kicker, a bold title whose words blur in, the intro, and an
 * illustration on the far side (hidden on phones, so the page starts high).
 * The illustration is multiplied onto the cream, so it has no box.
 */
export function PageHeader({
  title,
  intro,
  kicker,
  image,
  children,
}: {
  title: string;
  intro?: string;
  /** A small label above the title. */
  kicker?: string;
  image?: Illustration;
  /** Shown under the intro, such as a search box. */
  children?: ReactNode;
}) {
  return (
    <header className="bg-canvas">
      <div
        className={`container-page grid items-center gap-8 py-10 sm:py-14 ${image ? "sm:grid-cols-[1.3fr_1fr] lg:py-10" : ""}`}
      >
        <div className="flex max-w-2xl flex-col gap-4">
          {kicker && (
            <span className="hero-rise text-leaf text-xs font-semibold tracking-[0.2em] uppercase">
              {kicker}
            </span>
          )}
          <h1 className="text-4xl leading-[1.08] text-balance sm:text-5xl lg:text-6xl rtl:leading-normal">
            <AnimatedWords text={title} />
          </h1>
          {intro && (
            <p
              className="hero-rise text-ink/65 max-w-xl text-lg whitespace-pre-line"
              style={{ "--delay": `${wordsDelay(title)}ms` } as CSSProperties}
            >
              {intro}
            </p>
          )}
          {children && (
            <div
              className="hero-rise mt-2"
              style={
                { "--delay": `${wordsDelay(title) + 80}ms` } as CSSProperties
              }
            >
              {children}
            </div>
          )}
        </div>
        {image && (
          <div
            className="hero-rise relative aspect-square w-full max-w-[19rem] justify-self-end max-sm:hidden lg:max-w-sm"
            style={{ "--delay": "120ms" } as CSSProperties}
          >
            <Image
              src={`/images/illustrations/${image}.webp`}
              alt=""
              fill
              preload
              sizes="(min-width: 1024px) 384px, 304px"
              className="object-contain mix-blend-multiply"
            />
          </div>
        )}
      </div>
    </header>
  );
}
