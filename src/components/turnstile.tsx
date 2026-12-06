"use client";

import { useEffect, useRef } from "react";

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
    script.addEventListener("error", reject);
  });
}

/** A token works once. Change `key` after each submit to get a new one. */
export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id: string | undefined;
    let api: TurnstileApi | undefined;
    let gone = false;
    load().then((loaded) => {
      if (gone || !box.current) return;
      api = loaded;
      id = api.render(box.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        callback: onToken,
        "expired-callback": () => onToken(""),
      });
    });
    return () => {
      gone = true;
      if (id) api?.remove(id);
      onToken("");
    };
  }, [onToken]);

  return <div ref={box} className="min-h-16" />;
}
