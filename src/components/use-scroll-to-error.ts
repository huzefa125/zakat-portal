"use client";

import { useEffect, useRef } from "react";

const CONTROL =
  'input:not([type="hidden"]), textarea, [role="combobox"], select:not([aria-hidden="true"])';

/**
 * After a submit comes back with errors, brings the first one into view and
 * puts the cursor in its field. `result` is whatever changes on each reply
 * (the action state or the error message).
 */
export function useScrollToError<T extends HTMLElement = HTMLFormElement>(
  result: unknown,
) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !result) return;
    // Wait for the error text to be on screen.
    const frame = requestAnimationFrame(() => {
      const error = root.querySelector<HTMLElement>(
        '[aria-invalid="true"], p.text-destructive, [role="alert"]',
      );
      if (!error) return;
      const field = error.matches(CONTROL) ? error : fieldFor(error, root);
      const target = field ?? error;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      field?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [result]);
  return ref;
}

/**
 * The field an error message belongs to: the closest one before it, looking
 * only a couple of levels up so a message for the whole form stays alone.
 */
function fieldFor(error: HTMLElement, root: HTMLElement) {
  let box = error.parentElement;
  for (let depth = 0; box && box !== root && depth < 2; depth++) {
    const before = [...box.querySelectorAll<HTMLElement>(CONTROL)].filter(
      (c) =>
        !c.hasAttribute("disabled") &&
        c.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    if (before.length) return before[before.length - 1];
    box = box.parentElement;
  }
  return null;
}
