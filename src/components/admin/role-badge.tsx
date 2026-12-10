import type { AdminRole } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";

/** Owner is solid black, staff outlined, everyone else a plain donor label. */
export function RoleBadge({ role }: { role: AdminRole | null }) {
  if (role === "OWNER") return <Badge>Owner</Badge>;
  if (role === "STAFF") return <Badge variant="outline">Staff</Badge>;
  return <span className="text-xs text-muted-foreground">Donor</span>;
}
