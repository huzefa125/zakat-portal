import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/org/auth-card";
import { ResetPasswordForm } from "@/components/password-recovery";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Set a new password" };

export default function OrgResetPasswordPage({
  searchParams,
}: PageProps<"/org/reset-password">) {
  return (
    <AuthCard
      title="Set a new password"
      description="Choose the password you will sign in with."
    >
      <Suspense fallback={<Skeleton className="h-48" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({
  searchParams,
}: Pick<PageProps<"/org/reset-password">, "searchParams">) {
  const query = await searchParams;
  const token = typeof query.token === "string" ? query.token : "";
  return (
    <ResetPasswordForm
      area="/org"
      token={token}
      broken={!token || query.error !== undefined}
    />
  );
}
