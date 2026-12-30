import { redirect } from "next/navigation";
import { LanguageSwitch } from "@/components/language-switch";
import { LoginForm } from "@/components/login-form";
import { dictionaryFor } from "@/i18n";
import { DEMO_USERS } from "@/server/demo-users";
import { currentLang, currentOfficer } from "@/server/session";

export default async function LoginPage() {
  if (await currentOfficer()) redirect("/");
  const lang = await currentLang();
  const t = dictionaryFor(lang);
  return (
    <main className="login">
      <LanguageSwitch lang={lang} />
      <h1>{t.appName}</h1>
      <p className="lead">{t.tagline}</p>
      <LoginForm lang={lang} officers={DEMO_USERS} />
      <p className="hint">{t.demoNotice}</p>
    </main>
  );
}
