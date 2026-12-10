import type { DonationStatus } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// One status token per state, soft fill from the same colour (EP CRM rule).
const styles: Record<DonationStatus, string> = {
  PAID: "border-status-approved/30 bg-status-approved/10 text-status-approved",
  PENDING: "border-border bg-muted text-muted-foreground",
  PROCESSING:
    "border-status-pending/30 bg-status-pending/10 text-status-pending",
  FAILED:
    "border-status-rejected/30 bg-status-rejected/10 text-status-rejected",
  REFUNDED: "border-status-changes/30 bg-status-changes/10 text-status-changes",
  DISPUTED:
    "border-status-rejected/30 bg-status-rejected/10 text-status-rejected",
};

export const statusLabel = (status: DonationStatus) =>
  status.charAt(0) + status.slice(1).toLowerCase();

export function StatusBadge({ status }: { status: DonationStatus }) {
  return (
    <Badge variant="outline" className={cn("font-medium", styles[status])}>
      {statusLabel(status)}
    </Badge>
  );
}
