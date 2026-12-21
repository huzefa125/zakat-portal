"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SelectOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};

// The dropdown can't hold an empty value, so "" choices travel as this.
const EMPTY = "__empty__";

/**
 * A styled dropdown that works inside a plain HTML form, like <select>:
 * it submits under `name`, takes `required`, and resets with the form.
 * Options may use "" for "none" choices.
 */
export function FormSelect({
  id,
  name,
  options,
  placeholder,
  defaultValue = "",
  value,
  onValueChange,
  required,
  disabled,
  invalid,
  className,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: {
  id?: string;
  name: string;
  options: readonly SelectOption[];
  placeholder?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  /** Draws the field in the error colour, e.g. after the server rejected it. */
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  const [inner, setInner] = useState(defaultValue);
  const [missing, setMissing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const resetting = useRef(false);
  const current = value ?? inner;
  const hasEmpty = options.some((o) => o.value === "");

  // A required dropdown left empty: the browser stops the submit on the
  // hidden form field, so mark the visible one too.
  useEffect(() => {
    const field = wrap.current?.querySelector("select");
    if (!field) return;
    const onInvalid = () => setMissing(true);
    field.addEventListener("invalid", onInvalid);
    // React resets a form after its action runs. A dropdown the page controls
    // keeps the page's value, like a controlled <select> would.
    const form = field.closest("form");
    const onReset = () => {
      resetting.current = true;
      queueMicrotask(() => (resetting.current = false));
    };
    form?.addEventListener("reset", onReset, { capture: true });
    return () => {
      field.removeEventListener("invalid", onInvalid);
      form?.removeEventListener("reset", onReset, { capture: true });
    };
  }, []);

  function change(next: string) {
    if (resetting.current && value !== undefined) return;
    const real = next === EMPTY ? "" : next;
    setInner(real);
    setMissing(false);
    onValueChange?.(real);
  }

  return (
    <div ref={wrap} className="relative w-full">
      <Select
        // No name: Radix's own hidden field goes stale when the form resets,
        // so the value shown is what the hidden input below submits.
        required={required}
        disabled={disabled}
        value={current === "" ? (hasEmpty ? EMPTY : "") : current}
        onValueChange={change}
      >
        <SelectTrigger
          id={id}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          aria-invalid={invalid || missing || undefined}
          className={cn("w-full", className)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent
          position="popper"
          // Room for the sticky header, so the list never opens over it.
          collisionPadding={{ top: 72, bottom: 8 }}
          className="max-h-[min(18rem,var(--radix-select-content-available-height))] w-(--radix-select-trigger-width)"
        >
          {options.map((o) => (
            <SelectItem
              key={o.value || EMPTY}
              value={o.value || EMPTY}
              disabled={o.disabled}
            >
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <input type="hidden" name={name} value={current} />
    </div>
  );
}
