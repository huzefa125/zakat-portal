import { Badge } from "@/components/ui/badge";

/** Super admin is solid black, other roles outlined, everyone else a donor label. */
export function RoleBadge({ role }: { role: string | null }) {
  if (role === "Super admin") return <Badge>Super admin</Badge>;
  if (role) return <Badge variant="outline">{role}</Badge>;
  return <span className="text-xs text-muted-foreground">Donor</span>;
}
