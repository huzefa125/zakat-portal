import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/org/auth-card";
import { OrgAuthForm } from "@/components/org/org-auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function OrgLoginPage() {
  return (
    <AuthCard
      title="Sign in"
      description="Manage your organization and its campaigns."
      footer={
        <>
          New organization?{" "}
          <Link
            href="/org/signup"
            className="font-medium text-foreground underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <OrgAuthForm mode="login" />
    </AuthCard>
  );
}
