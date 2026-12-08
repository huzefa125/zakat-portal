/** Two tilted ribbons with a phrase scrolling along them, in the hero's green and gold. */
export function Marquee({ text }: { text: string }) {
  const run = (starClass: string) => (
    <span className="flex shrink-0 items-center gap-8 pe-8">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="flex items-center gap-8">
          {text}
          <Star className={starClass} />
        </span>
      ))}
    </span>
  );
  const ribbon = (className: string, starClass: string, reverse = false) => (
    <div className={`overflow-hidden py-4 ${className}`}>
      {/* Left to right in every language, so the loop lines up. */}
      <div
        dir="ltr"
        className={`motion-safe:animate-marquee flex w-max text-3xl font-medium whitespace-nowrap sm:text-5xl ${reverse ? "[animation-direction:reverse]" : ""}`}
      >
        {run(starClass)}
        {run(starClass)}
      </div>
    </div>
  );

  return (
    <div aria-hidden="true" className="relative overflow-hidden py-16">
      {ribbon(
        "bg-emerald-deep relative z-10 -mx-4 rotate-[-2deg] text-white shadow-[0_20px_40px_-20px_rgb(8_61_41/0.6)]",
        "text-gold",
      )}
      {ribbon(
        "bg-gold text-emerald-deep -mx-4 -mt-8 rotate-[1.5deg]",
        "text-emerald-deep",
        true,
      )}
    </div>
  );
}

/** A four-pointed sparkle between the phrases. */
function Star({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-7 shrink-0 fill-current sm:size-9 ${className}`}
    >
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
    </svg>
  );
}
