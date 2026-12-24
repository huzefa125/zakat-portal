import type { PayoutStatus } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { PAYOUT_STATUS_LABELS } from "@/modules/payouts/balances";

const VARIANT: Record<
  PayoutStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  REQUESTED: "secondary",
  FIRST_APPROVED: "secondary",
  APPROVED: "outline",
  PAID: "default",
  REJECTED: "destructive",
  CANCELED: "outline",
};

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  return (
    <Badge variant={VARIANT[status]}>{PAYOUT_STATUS_LABELS[status]}</Badge>
  );
}
