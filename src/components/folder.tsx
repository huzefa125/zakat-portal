import type { CSSProperties, ReactNode } from "react";

/**
 * A card shaped like a file folder: a tab on the leading top edge.
 * `tone` is any CSS colour; the tab and the body share it.
 */
export function Folder({
  tone,
  className = "",
  children,
}: {
  tone: string;
  className?: string;
  children: ReactNode;
}) {
  // One box cut to the folder outline (see .folder in globals.css), so a
  // photo or colour fills the tab and the body as a single piece.
  return (
    <div
      className={`folder relative flex flex-col overflow-hidden bg-(--tone) pt-4 ${className}`}
      style={{ "--tone": tone } as CSSProperties}
    >
      {children}
    </div>
  );
}

/** Round button with an arrow pointing up and away. */
export function ArrowDot({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-full ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-4 fill-none stroke-current rtl:-scale-x-100"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 17 17 7M8 7h9v9" />
      </svg>
    </span>
  );
}
