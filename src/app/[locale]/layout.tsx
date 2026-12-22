import type { Metadata } from "next";
import {
  Alexandria,
  Fraunces,
  Gulzar,
  Noto_Nastaliq_Urdu,
  Poppins,
} from "next/font/google";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { directionOf, routing, type AppLocale } from "@/i18n/routing";
import { SiteFooter } from "@/components/site-footer";
import { SiteFormGuard } from "@/components/site-form-guard";
import { SiteNav } from "@/components/site-nav";
import "../globals.css";

// preload: false, so a font file is downloaded only by pages that use it.
// Poppins is not a variable font, so each weight in use is listed.
const latin = Poppins({
  variable: "--font-latin",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  preload: false,
});
// The serif for editorial headings (font-display). English only: Urdu and
// Arabic headings keep their own fonts.
const display = Fraunces({
  variable: "--font-display",
  style: ["normal", "italic"],
  subsets: ["latin"],
  preload: false,
});
const urduHeading = Gulzar({
  variable: "--font-heading",
  weight: "400",
  subsets: ["arabic"],
  preload: false,
});
const urdu = Noto_Nastaliq_Urdu({
  variable: "--font-urdu",
  subsets: ["arabic"],
  preload: false,
});
const arabic = Alexandria({
  variable: "--font-arabic",
  subsets: ["arabic"],
  preload: false,
});

const fontClass: Record<AppLocale, string> = {
  en: `${latin.variable} ${display.variable}`,
  ur: `${urdu.variable} ${urduHeading.variable}`,
  ar: arabic.variable,
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: t("title"),
    description: t("description"),
  };
}

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    // Browser extensions often add attributes to <html> before React loads.
    <html
      suppressHydrationWarning
      lang={locale}
      dir={directionOf(locale)}
      className={`${fontClass[locale]} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <SiteNav />
          {children}
          <SiteFooter />
          <SiteFormGuard />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
