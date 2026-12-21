"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  checkExtra,
  focusIfFirst,
  problemWith,
  visibleControl,
  type Control,
  type FieldMessages,
} from "@/lib/field-check";

export type GuardMessages = FieldMessages & {
  offline: string;
  linkExpired: string;
};

const isControl = (target: EventTarget | null): target is Control =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement;

/**
 * In every root layout. Replaces the browser's popup on any field, in any
 * form, with a red message under that field, and says when the visitor is
 * offline or an emailed link no longer works.
 */
export function FormGuard({ messages }: { messages: GuardMessages }) {
  useEffect(() => watchFields(messages), [messages]);
  const online = useSyncExternalStore(
    watchConnection,
    () => navigator.onLine,
    () => true,
  );
  const badLink = useSearchMatch(
    /[?&]error=(token_expired|invalid_token|user_not_found|invalid_user)\b/i,
  );
  // The reset pages explain a bad link themselves, with a way to get a new one.
  const onReset = usePathMatch(/\/reset-password$/);

  const text = !online
    ? messages.offline
    : badLink && !onReset
      ? messages.linkExpired
      : "";
  if (!text) return null;
  return (
    <p
      role="alert"
      className="fixed inset-x-0 bottom-0 z-[60] bg-red-700 px-5 py-3 text-center text-sm font-medium text-white"
    >
      {text}
    </p>
  );
}

function watchConnection(changed: () => void) {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
}

const never = () => () => {};

/** Whether the page's query string matches; false until the page is live. */
export function useSearchMatch(pattern: RegExp) {
  return useSyncExternalStore(
    never,
    () => pattern.test(window.location.search),
    () => false,
  );
}

function usePathMatch(pattern: RegExp) {
  return useSyncExternalStore(
    never,
    () => pattern.test(window.location.pathname),
    () => false,
  );
}

function watchFields(messages: FieldMessages) {
  const shown = new Map<Control, { note: HTMLElement; described: string }>();
  let count = 0;

  function clear(control: Control) {
    const entry = shown.get(control);
    if (!entry) return;
    shown.delete(control);
    entry.note.remove();
    const field = visibleControl(control);
    field.removeAttribute("aria-invalid");
    if (entry.described)
      field.setAttribute("aria-describedby", entry.described);
    else field.removeAttribute("aria-describedby");
  }

  function show(control: Control) {
    // Fields that have left the page since.
    for (const old of shown.keys()) if (!old.isConnected) clear(old);
    const text = problemWith(control, messages);
    const entry = shown.get(control);
    if (entry) {
      entry.note.textContent = text;
      return;
    }
    const field = visibleControl(control);
    const note = document.createElement("span");
    note.id = `field-problem-${++count}`;
    note.className = "field-problem";
    note.textContent = text;
    // Below the whole box, when the field shares it with a "$" or a button.
    let place: HTMLElement = field;
    while (place.parentElement?.classList.contains("relative"))
      place = place.parentElement;
    place.after(note);
    const described = field.getAttribute("aria-describedby") ?? "";
    shown.set(control, { note, described });
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", `${described} ${note.id}`.trim());
  }

  function onInvalid(event: Event) {
    const control = event.target;
    if (!isControl(control)) return;
    event.preventDefault();
    show(control);
    focusIfFirst(control, control.form);
  }

  // While typing, only an error already on show is updated.
  function onInput(event: Event) {
    const control = event.target;
    if (!isControl(control)) return;
    checkExtra(control);
    if (!shown.has(control)) return;
    if (control.validity.valid) clear(control);
    else show(control);
  }

  // On leaving a field, a value that can't be right is pointed out.
  function onChange(event: Event) {
    const control = event.target;
    if (!isControl(control)) return;
    checkExtra(control);
    if (control.validity.valid) clear(control);
    else if (control.value || control.validity.badInput) show(control);
  }

  function onReset(event: Event) {
    for (const control of [...shown.keys()])
      if (control.form === event.target) clear(control);
  }

  document.addEventListener("invalid", onInvalid, true);
  document.addEventListener("input", onInput, true);
  document.addEventListener("change", onChange, true);
  document.addEventListener("reset", onReset, true);
  return () => {
    document.removeEventListener("invalid", onInvalid, true);
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("reset", onReset, true);
    for (const control of [...shown.keys()]) clear(control);
  };
}
