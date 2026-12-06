import type { ComponentProps } from "react";

export function Field({
  label,
  ...input
}: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <input {...input} className="input font-normal" />
    </label>
  );
}

export const buttonClass = "btn-primary w-full py-3.5 text-base";
