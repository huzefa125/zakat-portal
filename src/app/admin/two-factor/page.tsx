import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { TwoFactorSetup } from "@/components/admin/two-factor-setup";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { currentAdmin } from "@/modules/admin";

export const metadata: Metadata = { title: "Two-factor sign-in" };

/**
 * Where an admin without an authenticator app is sent (see requireAdmin).
 * Outside the panel layout, which would send them straight back here.
 */
export default function TwoFactorPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface-sunken px-5 py-16">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Logo className="size-7" />
        The Hope Good Admin
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-lg">Two-factor sign-in</CardTitle>
        </CardHeader>
        <Suspense
          fallback={
            <CardContent>
              <Skeleton className="h-32 w-full" />
            </CardContent>
          }
        >
          <Body />
        </Suspense>
      </Card>
    </main>
  );
}

/** Reads the session, so it renders at request time. */
async function Body() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");

  if (admin.twoFactorEnabled) {
    return (
      <>
        <CardContent>
          <CardDescription>
            Your account asks for a code from your authenticator app at every
            sign-in.
          </CardDescription>
        </CardContent>
        <CardFooter className="gap-2">
          <Button asChild>
            <Link href="/admin">Go to the admin panel</Link>
          </Button>
        </CardFooter>
      </>
    );
  }

  return (
    <>
      <CardContent className="flex flex-col gap-4">
        <CardDescription>
          Admin accounts need a code from an authenticator app, as well as the
          password, to sign in. Set it up once to open the admin panel.
        </CardDescription>
        <TwoFactorSetup />
      </CardContent>
      <CardFooter>
        <SignOutButton />
      </CardFooter>
    </>
  );
}
