import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "No access" };

export default function NoAccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-sunken px-5 py-16">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-lg">No admin access</CardTitle>
          <CardDescription>
            You are signed in, but this account has not been given access to the
            admin panel. Ask an owner to add you, or sign in with another
            account.
          </CardDescription>
        </CardHeader>
        <CardFooter className="gap-2">
          <SignOutButton />
          <Button variant="outline" asChild>
            <Link href="/">Go to the site</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
