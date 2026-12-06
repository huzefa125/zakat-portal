import Image from "next/image";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { FeatureIcon } from "./feature-icon";
import { Folder } from "./folder";
import { PageHeader } from "./page-header";

/** A short heading, then a form beside one photo and the reassurances. */
export function SplitPage({
  title,
  intro,
  tag,
  image,
  children,
}: {
  title: string;
  intro?: string;
  tag?: string;
  image: string;
  children: ReactNode;
}) {
  const t = useTranslations("Home.features");
  return (
    <>
      <PageHeader title={title} intro={intro} tag={tag} />
      <div className="container-page grid items-start gap-6 pb-20 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-[2rem] border border-black/[0.08] bg-white p-6 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.35)] sm:p-10">
          {children}
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-28">
          <Folder tone="#3a3a36" className="h-64 max-lg:hidden">
            <Image
              src={image}
              alt=""
              fill
              sizes="(min-width: 1024px) 420px, 100vw"
              className="object-cover"
            />
          </Folder>
          {(["secure", "receipt"] as const).map((key) => (
            <div
              key={key}
              className="bg-cream flex items-start gap-4 rounded-3xl p-5"
            >
              <FeatureIcon name={key} />
              <div>
                <h2 className="text-lg">{t(`${key}.title`)}</h2>
                <p className="mt-1 text-sm text-black/60">{t(`${key}.text`)}</p>
              </div>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}
