"use client";

import { useTranslations } from "next-intl";
import { MessageCard } from "@/components/message-card";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations("Errors.page");
  return (
    <main>
      <MessageCard>
        <h1 className="text-4xl">{t("title")}</h1>
        <p role="alert" className="text-black/60">
          {t("text")}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button className="btn-primary" onClick={() => retry()}>
            {t("retry")}
          </button>
          <Link href="/" className="btn-secondary">
            {t("home")}
          </Link>
        </div>
      </MessageCard>
    </main>
  );
}
