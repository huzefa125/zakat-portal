import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { FormGuard } from "@/components/form-guard";
import { TooltipProvider } from "@/components/ui/tooltip";
import en from "../../../messages/en.json";
import "../admin/admin.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    template: "%s · The Hope Good for organizations",
    default: "The Hope Good for organizations",
  },
  robots: { index: false, follow: false },
};

/** Root layout of the organization portal: English, same look as the admin panel. */
export default function OrgRootLayout({ children }: LayoutProps<"/org">) {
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
