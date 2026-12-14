import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/org/auth-card";
import { OrgAuthForm } from "@/components/org/org-auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default function OrgSignupPage() {
  return (
    <AuthCard
      title="Register your organization"
      description="Create a login, verify your email, then fill in your organization's details."
      footer={
        <>
          Already registered?{" "}
          <Link
            href="/org/login"
            className="font-medium text-foreground underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <OrgAuthForm mode="signup" />
    </AuthCard>
  );
}
