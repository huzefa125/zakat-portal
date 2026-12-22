import { AlertTriangle, CircleAlert, Info } from "lucide-react";
import type { Extracted, Flag } from "@/modules/orgs/document-flags";

const LEVEL = {
  danger: {
    icon: CircleAlert,
    className: "border-red-200 bg-red-50 text-red-800",
  },
  warn: {
    icon: AlertTriangle,
    className: "border-amber-200 bg-amber-50 text-amber-900",
  },
  info: {
    icon: Info,
    className: "border-border bg-muted/50 text-muted-foreground",
  },
} as const;

/** The AI's flags on one document, most serious first. */
export function FlagList({ flags }: { flags: Flag[] }) {
  if (!flags.length) return null;
  const order = { danger: 0, warn: 1, info: 2 };
  return (
    <ul className="flex flex-col gap-1.5">
      {[...flags]
        .sort((a, b) => order[a.level] - order[b.level])
        .map((f) => {
          const { icon: Icon, className } = LEVEL[f.level];
          return (
            <li
              key={f.code}
              className={`flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs ${className}`}
            >
              <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>{f.message}</span>
            </li>
          );
        })}
    </ul>
  );
}

/** What the AI read from a document, to compare with the original. */
export function ReadFacts({ read }: { read: Extracted }) {
  const rows: [string, string][] = [
    ["Document", read.documentType],
    ["Name", read.organizationName],
    ["Number", read.registrationNumber],
    ["Issued", read.issueDate],
    ["Expires", read.expiryDate],
    ["Address", read.address],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd>
            {value || <span className="text-muted-foreground">Not found</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Counts of serious and minor flags across documents. */
export function flagCounts(flags: Flag[][]) {
  const all = flags.flat();
  return {
    danger: all.filter((f) => f.level === "danger").length,
    warn: all.filter((f) => f.level === "warn").length,
  };
}
