import { Backdrop } from "./backdrop";
import { HeroArt } from "./hero-art";

export function PageHeader({
  title,
  intro,
  image,
}: {
  title: string;
  intro?: string;
  image: string;
}) {
  return (
    <header className="relative isolate overflow-hidden">
      <Backdrop />
      <div className="container-page grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-4xl font-bold uppercase sm:text-6xl rtl:leading-normal">
            {title}
          </h1>
          {intro && <p className="mt-5 max-w-md text-black/55">{intro}</p>}
        </div>
        <div className="mx-auto w-full max-w-sm max-lg:hidden">
          <HeroArt src={image} />
        </div>
      </div>
    </header>
  );
}
