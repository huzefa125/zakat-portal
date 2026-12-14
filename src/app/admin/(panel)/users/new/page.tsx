import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddUserForm } from "@/components/admin/add-user-form";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { can, requireAdmin, roleChoices } from "@/modules/admin";
import { addUserAction } from "./actions";

export const metadata: Metadata = { title: "Add user" };

export default function AddUserPage() {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/users">
          <ArrowLeft /> All users
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-80 rounded-xl" />}>
        <AddUser />
      </Suspense>
    </div>
  );
}

async function AddUser() {
  const admin = await requireAdmin("users.manage");
  const roles = can(admin, "super") ? await roleChoices() : null;
  return (
    <SectionCard title="Add user">
      <p className="mb-5 max-w-xl text-sm text-muted-foreground">
        We email them a link to choose a password. The link works for one hour;
        you can resend it from their page.
      </p>
      <AddUserForm action={addUserAction} roles={roles} />
    </SectionCard>
  );
}
