"use client";

import { useState, type FormEvent } from "react";

type Errors = Record<string, string | undefined>;
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Reply = { ok: boolean; errors?: Errors } | null;

/**
 * Shows the browser's own checks (`required`, `type="email"`...) as red text
 * under the field instead of a popup, together with the errors the server
 * sent back. Spread `formProps` on the form and read `errors` by field name.
 *
 * `reply` is the last answer from the server; a new one clears what was here.
 */
export function useFieldErrors(
  reply: Reply,
  /** What to say when a field is left empty, by field name. */
  missing: Record<string, string> = {},
) {
  const [local, setLocal] = useState<{ reply: Reply; errors: Errors }>({
    reply,
    errors: {},
  });
  const current = local.reply === reply ? local.errors : {};

  function set(name: string, error: string | undefined) {
    setLocal((last) => ({
      reply,
      errors: { ...(last.reply === reply ? last.errors : {}), [name]: error },
    }));
  }

  return {
    // An edited field is kept as undefined, which hides the server's error.
    errors: { ...reply?.errors, ...current } as Errors,
    /** The last reply is out of date: something was changed or refused since. */
    stale: Object.keys(current).length > 0,
    formProps: {
      onInvalidCapture(event: FormEvent<HTMLFormElement>) {
        const control = event.target as Control;
        const name = nameOf(control);
        if (!name) return;
        event.preventDefault();
        set(name, messageFor(control, missing[name]));
        const first = event.currentTarget.querySelector(
          "input:invalid, textarea:invalid, select:invalid",
        );
        if (first !== control) return;
        const visible = visibleControl(control);
        visible.scrollIntoView({ behavior: "smooth", block: "center" });
        visible.focus({ preventScroll: true });
      },
      onChange(event: FormEvent<HTMLFormElement>) {
        const name = nameOf(event.target as Control);
        if (name && (current[name] || (reply && !reply.ok)))
          set(name, undefined);
      },
    },
  };
}

// A FormSelect checks itself with a nameless hidden <select>; the name is on
// the hidden input next to it.
function nameOf(control: Control) {
  return (
    control.name ||
    control.parentElement?.querySelector<HTMLInputElement>(
      'input[type="hidden"]',
    )?.name
  );
}

function visibleControl(control: Control): HTMLElement {
  if (!(control instanceof HTMLSelectElement)) return control;
  return (
    control.parentElement?.querySelector<HTMLElement>('[role="combobox"]') ??
    control
  );
}

function messageFor(control: Control, missing?: string) {
  const { validity } = control;
  if (validity.valueMissing) return missing ?? "Fill in this field.";
  if (validity.typeMismatch && control.type === "email")
    return "Enter a valid email.";
  if (validity.typeMismatch && control.type === "url")
    return "Enter the full address, starting with https://";
  if (validity.tooShort && "minLength" in control)
    return `Use at least ${control.minLength} characters.`;
  return control.validationMessage;
}
