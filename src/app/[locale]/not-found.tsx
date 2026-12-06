import { useTranslations } from "next-intl";
import { MessageCard } from "@/components/message-card";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <main>
      <MessageCard>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="text-black/55">{t("text")}</p>
        <Link href="/" className="btn-primary">
          {t("home")}
        </Link>
      </MessageCard>
    </main>
  );
}
