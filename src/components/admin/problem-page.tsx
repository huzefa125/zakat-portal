"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** A page that failed or does not exist, in the admin and org portals. */
export function ProblemPage({
  title,
  text,
  home,
  retry,
}: {
  title: string;
  text: string;
  home: string;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {retry && <Button onClick={() => retry()}>Try again</Button>}
        <Button asChild variant={retry ? "outline" : "default"}>
          <Link href={home}>Go to the start page</Link>
        </Button>
      </div>
    </div>
  );
}

export const FAILED = {
  title: "This page could not load",
  text: "Something went wrong on our side, or the connection dropped. Try again. If it keeps happening, come back in a few minutes.",
};
