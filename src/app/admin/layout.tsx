import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { FormGuard } from "@/components/form-guard";
import { TooltipProvider } from "@/components/ui/tooltip";
import en from "../../../messages/en.json";
import "./admin.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    template: "%s · The Hope Good admin",
    default: "The Hope Good admin",
  },
  // Never in search results.
  robots: { index: false, follow: false },
};

/**
 * Root layout for the admin panel: English, black and white (shadcn/ui, after
 * the EP CRM design). It loads admin.css, not the donor site's globals.css.
 */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html
      suppressHydrationWarning
      lang="en"
      dir="ltr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <TooltipProvider>{children}</TooltipProvider>
        <FormGuard messages={en.Errors} />
      </body>
    </html>
  );
}
