import type { ReactNode } from "react";
import { Backdrop } from "./backdrop";
import { HeroArt } from "./hero-art";

/** Heading and striped photo on one side, a form on the other. */
export function SplitPage({
  title,
  intro,
  image,
  children,
}: {
  title: string;
  intro?: string;
  image: string;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate overflow-hidden">
      <Backdrop />
      <div className="container-page grid items-start gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div className="flex flex-col gap-5">
          <h1 className="text-4xl font-bold uppercase sm:text-6xl rtl:leading-normal">
            {title}
          </h1>
          {intro && (
            <p className="max-w-md whitespace-pre-line text-black/55">
              {intro}
            </p>
          )}
          <div className="mx-auto w-full max-w-md max-lg:hidden">
            <HeroArt src={image} />
          </div>
        </div>
        <div className="card">{children}</div>
      </div>
    </div>
  );
}
