import type { ReactNode } from "react";
import { Folder } from "./folder";
import { Logo } from "./logo";

/** A short, centred message such as a confirmation. */
export function MessageCard({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-lime/25 absolute start-1/2 top-0 -z-10 h-96 w-[40rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
      />
      <div className="mx-auto w-full max-w-xl px-5 py-20">
        <Folder tone="var(--color-cream)">
          <div className="flex flex-col items-center gap-5 px-6 pt-6 pb-10 text-center sm:px-10">
            <span className="flex size-20 items-center justify-center rounded-full bg-white">
              <Logo className="size-14" />
            </span>
            {children}
          </div>
        </Folder>
      </div>
    </div>
  );
}
