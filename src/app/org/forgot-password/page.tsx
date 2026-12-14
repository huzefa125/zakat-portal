import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/org/auth-card";
import { ForgotPasswordForm } from "@/components/password-recovery";

export const metadata: Metadata = { title: "Forgot password" };

export default function OrgForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password"
      description="Enter your email and we will send you a link to set a new password."
      footer={
        <Link
          href="/org/login"
          className="font-medium text-foreground underline"
        >
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm area="/org" />
    </AuthCard>
  );
}
