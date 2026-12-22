"use client";

import { useState, type FormEvent } from "react";
import { fieldName, type Control } from "@/lib/field-check";

type Errors = Record<string, string | undefined>;
type Reply = { ok?: boolean; errors?: Errors } | null;

/**
 * The errors a server action sent back, by field name. One is dropped as soon
 * as its field is edited, or when the form is refused before it is sent: the
 * form guard (see form-guard.tsx) then draws what is wrong. Spread `formProps`
 * on the form. `reply` is the last answer; a new one starts afresh.
 */
export function useFieldErrors(
  reply: Reply,
  /** What to say when a field is left empty, by field name. */
  missing: Record<string, string> = {},
) {
  const [changed, setChanged] = useState<{ reply: Reply; names: string[] }>({
    reply,
    names: [],
  });
  const names = changed.reply === reply ? changed.names : [];
  const errors: Errors = { ...reply?.errors };
  for (const name of names) delete errors[name];

  function drop(event: FormEvent<HTMLFormElement>) {
    const name = fieldName(event.target as Control) ?? "";
    setChanged((last) => {
      const known = last.reply === reply ? last.names : [];
      return known.includes(name) ? last : { reply, names: [...known, name] };
    });
  }

  return {
    errors,
    /** The last reply is out of date: something was changed or refused since. */
    stale: names.length > 0,
    formProps: {
      "data-missing": JSON.stringify(missing),
      onInvalidCapture: drop,
      onChange(event: FormEvent<HTMLFormElement>) {
        // "Saved." stays until something is wrong.
        if (reply && !reply.ok) drop(event);
      },
    },
  };
}
