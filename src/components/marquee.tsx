/** Two tilted ribbons with a phrase scrolling along them. */
export function Marquee({ text }: { text: string }) {
  const run = (
    <span className="flex shrink-0 items-center gap-6 pe-6">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="flex items-center gap-6">
          {text}
          <span aria-hidden="true">*</span>
        </span>
      ))}
    </span>
  );
  const ribbon = (className: string, reverse = false) => (
    <div className={`overflow-hidden py-3 ${className}`}>
      {/* Left to right in every language, so the loop lines up. */}
      <div
        dir="ltr"
        className={`motion-safe:animate-marquee flex w-max text-3xl whitespace-nowrap sm:text-4xl ${reverse ? "[animation-direction:reverse]" : ""}`}
      >
        {run}
        {run}
      </div>
    </div>
  );

  return (
    <div aria-hidden="true" className="relative overflow-hidden py-14">
      {ribbon("bg-forest text-lime -mx-4 rotate-[-2deg]")}
      {ribbon("bg-lime text-forest -mx-4 -mt-6 rotate-[1.5deg]", true)}
    </div>
  );
}
