"use client";

import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};

const SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function load(): Promise<TurnstileApi> {
  const w = window as unknown as { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(
      `script[src="${SRC}"]`,
    );
    if (!script) {
      script = document.createElement("script");
      script.src = SRC;
      document.head.append(script);
    }
    script.addEventListener("load", () => resolve(w.turnstile!));
    script.addEventListener("error", () => {
      // So that the next try loads it again.
      script.remove();
      reject(new Error("Turnstile did not load"));
    });
  });
}

/** A token works once. Change `key` after each submit to get a new one. */
export function Turnstile({
  onToken,
  failed = "The security check could not load. Check your internet connection, turn off any ad blocker, then reload the page.",
}: {
  onToken: (token: string) => void;
  /** Shown when the check can't load or run. */
  failed?: string;
}) {
  const [broken, setBroken] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id: string | undefined;
    let api: TurnstileApi | undefined;
    let gone = false;
    load()
      .then((loaded) => {
        if (gone || !box.current) return;
        api = loaded;
        id = api.render(box.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          callback: (token: string) => {
            setBroken(false);
            onToken(token);
          },
          "expired-callback": () => onToken(""),
          "error-callback": () => {
            onToken("");
            setBroken(true);
          },
        });
      })
      .catch(() => {
        if (!gone) setBroken(true);
      });
    return () => {
      gone = true;
      if (id) api?.remove(id);
      onToken("");
    };
  }, [onToken]);

  return (
    <div>
      <div ref={box} className={broken ? undefined : "min-h-16"} />
      {broken && (
        <p role="alert" className="field-problem">
          {failed}
        </p>
      )}
    </div>
  );
}
