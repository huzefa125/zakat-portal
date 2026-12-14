import type { CampaignReview, OrgStatus } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { REVIEW_LABELS, STATUS_LABELS } from "@/modules/orgs/rules";

type Variant = "default" | "secondary" | "outline" | "destructive";

const STATUS: Record<OrgStatus, Variant> = {
  DRAFT: "outline",
  SUBMITTED: "secondary",
  NEEDS_INFO: "outline",
  APPROVED: "default",
  REJECTED: "destructive",
  SUSPENDED: "destructive",
};

const REVIEW: Record<CampaignReview, Variant> = {
  APPROVED: "default",
  PENDING: "secondary",
  CHANGES: "outline",
};

export function OrgStatusBadge({ status }: { status: OrgStatus }) {
  return <Badge variant={STATUS[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function ReviewBadge({ review }: { review: CampaignReview }) {
  return <Badge variant={REVIEW[review]}>{REVIEW_LABELS[review]}</Badge>;
}
