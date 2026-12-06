import { getTranslations } from "next-intl/server";
import { AuthForm, type AuthMode } from "./auth-forms";
import { SplitPage } from "./split-page";

export async function AuthPage({ mode }: { mode: AuthMode }) {
  const t = await getTranslations("Auth");
  return (
    <main>
      <SplitPage
        title={t(mode)}
        intro={t(`intro.${mode}`)}
        image="/images/volunteers.jpg"
      >
        <AuthForm mode={mode} />
      </SplitPage>
    </main>
  );
}
