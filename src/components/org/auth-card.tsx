import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** The centred card used by the portal's sign-in and sign-up pages. */
export function AuthCard({
  title,
  description,
  children,
  footer,
  brand = "The Hope Good for organizations",
}: {
  brand?: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface-sunken px-5 py-16">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Logo className="size-7" />
        {brand}
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
      {footer && <p className="text-sm text-muted-foreground">{footer}</p>}
    </main>
  );
}
