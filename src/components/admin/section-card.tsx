import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Every block on an admin page is one of these: a title row (icon, heading,
 * optional action) over a body. After the EP CRM DetailCard.
 */
export function SectionCard({
  icon: Icon,
  title,
  action,
  className,
  bodyClassName,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs",
        className,
      )}
    >
      <div className="flex min-h-12 flex-wrap items-center gap-2 border-b px-4 py-2.5">
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
        <h2 className="text-sm font-semibold">{title}</h2>
        {action && (
          <div className="ml-auto flex items-center gap-2">{action}</div>
        )}
      </div>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}
