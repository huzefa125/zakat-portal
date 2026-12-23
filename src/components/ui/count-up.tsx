"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A number that rolls into place like an odometer the first time it scrolls
 * into view. Adapted from the 21st.dev "Count Up" component (slide effect),
 * without its animation libraries: each digit is a column of 0 to 9 moved
 * with a CSS transform. Screen readers get the plain number; with reduced
 * motion the digits show at once.
 */
export function CountUp({
  to,
  locale = "en",
  duration = 1600,
  className = "",
}: {
  to: number;
  locale?: string;
  /** Milliseconds for the ones column; higher places take a little longer. */
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [rolled, setRolled] = useState(false);
  const text = new Intl.NumberFormat(locale).format(to);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setRolled(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Only ASCII digits roll; anything else (separators, other scripts) stays put.
  const chars = [...text];
  const digitCount = chars.filter((char) => /\d/.test(char)).length;
  let seen = 0;

  return (
    <span ref={ref} dir="ltr" className={`inline-flex ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex tabular-nums">
        {chars.map((char, index) => {
          if (!/\d/.test(char)) return <span key={index}>{char}</span>;
          const place = digitCount - 1 - seen++;
          return (
            <span
              key={index}
              className="relative inline-block h-[1em] w-[1ch] overflow-hidden leading-none"
            >
              <span
                className="flex flex-col transition-transform ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none"
                style={{
                  transform: `translateY(-${rolled ? Number(char) * 10 : 0}%)`,
                  transitionDuration: `${duration + place * 250}ms`,
                }}
              >
                {Array.from({ length: 10 }, (_, digit) => (
                  <span key={digit} className="h-[1em] text-center">
                    {digit}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
