import type { CSSProperties } from "react";

/**
 * Text whose words blur in one after another, as in the home hero.
 * The motion is in globals.css (.hero-word) and is skipped for reduced motion.
 */
export function AnimatedWords({
  text,
  step = 90,
}: {
  text: string;
  /** Milliseconds between words. */
  step?: number;
}) {
  return text.split(" ").map((word, i) => (
    <span key={i}>
      <span
        className="hero-word inline-block"
        style={{ "--delay": `${i * step}ms` } as CSSProperties}
      >
        {word}
      </span>{" "}
    </span>
  ));
}

/** Time for all of a text's words to start, to delay what follows them. */
export function wordsDelay(text: string, step = 90) {
  return text.split(" ").length * step + 150;
}
