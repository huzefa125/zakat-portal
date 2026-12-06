import type { ReactNode } from "react";
import { Backdrop } from "./backdrop";
import { Logo } from "./logo";

/** A short, centred message such as a confirmation. */
export function MessageCard({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden">
      <Backdrop />
      <div className="mx-auto w-full max-w-xl px-5 py-20">
        <div className="card relative flex flex-col items-center gap-5 text-center">
          <span className="absolute -start-2 -top-2 size-4 rounded-full bg-[#a3a3a3]" />
          <span className="absolute -end-3 top-1/2 size-5 rounded-full bg-[#111111]" />
          <span className="absolute -bottom-2 start-12 size-4 rounded-full bg-[#525252]" />
          <Logo className="size-20" />
          {children}
        </div>
      </div>
    </div>
  );
}
