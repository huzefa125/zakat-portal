const paths = {
  secure: "M12 3 5 6v5c0 4.5 3 8.4 7 10 4-1.6 7-5.5 7-10V6zM9 12l2 2 4-4",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  guest: "M13 3 5 14h6l-1 7 8-11h-6z",
  languages:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
};

export type FeatureName = keyof typeof paths;

/**
 * `plain` draws only the icon, in the current text color, without the badge;
 * `className` then sets its size (default size-5).
 */
export function FeatureIcon({
  name,
  plain = false,
  className = "size-5",
}: {
  name: FeatureName;
  plain?: boolean;
  className?: string;
}) {
  if (plain)
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`shrink-0 fill-none stroke-current ${className}`}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[name]} />
      </svg>
    );
  return (
    <span className="text-forest flex size-12 shrink-0 items-center justify-center rounded-full bg-white">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-6 fill-none stroke-current"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[name]} />
      </svg>
    </span>
  );
}
