import { useId } from "react";

// Each stripe is [column centre, top, height] before the whole set is tilted.
const stripes = [
  [149, 185, 275],
  [263, 40, 345],
  [263, 399, 160],
  [377, 36, 150],
  [377, 200, 380],
  [491, 130, 305],
];

/** A photo cut into tilted, rounded stripes. */
export function HeroArt({ src, alt = "" }: { src: string; alt?: string }) {
  const clip = useId();
  return (
    <svg
      viewBox="45 40 560 540"
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className="h-auto w-full"
    >
      <defs>
        <clipPath id={clip}>
          {stripes.map(([x, y, height]) => (
            <rect
              key={`${x}-${y}`}
              x={x - 52}
              y={y}
              width="104"
              height={height}
              rx="52"
              transform="rotate(42 320 300)"
            />
          ))}
        </clipPath>
      </defs>
      <image
        href={src}
        width="640"
        height="600"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${clip})`}
      />
      <circle cx="66" cy="150" r="10" fill="#a3a3a3" />
      <circle cx="62" cy="465" r="12" fill="#525252" />
      <circle cx="588" cy="292" r="14" fill="#111111" />
    </svg>
  );
}
