import { Badge } from "@/components/ui/badge";

/** "Signed in", or "Failed" with the reason. */
export function LoginResult({
  success,
  reason,
}: {
  success: boolean;
  reason: string | null;
}) {
  return success ? (
    <Badge variant="outline">Signed in</Badge>
  ) : (
    <span className="flex flex-wrap items-center gap-2">
      <Badge variant="destructive">Failed</Badge>
      <span className="text-xs text-muted-foreground">{reason}</span>
    </span>
  );
}
