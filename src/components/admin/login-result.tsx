import { Badge } from "@/components/ui/badge";
import { CODE_NEEDED } from "@/modules/admin/login-events";

/** "Signed in", "Code needed", or "Failed" with the reason. */
export function LoginResult({
  success,
  reason,
}: {
  success: boolean;
  reason: string | null;
}) {
  if (reason === CODE_NEEDED)
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">Code needed</Badge>
        <span className="text-xs text-muted-foreground">{reason}</span>
      </span>
    );
  return success ? (
    <Badge variant="outline">Signed in</Badge>
  ) : (
    <span className="flex flex-wrap items-center gap-2">
      <Badge variant="destructive">Failed</Badge>
      <span className="text-xs text-muted-foreground">{reason}</span>
    </span>
  );
}
