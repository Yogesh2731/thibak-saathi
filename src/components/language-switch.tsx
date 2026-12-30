import { dictionaryFor, type Lang } from "@/i18n";
import { changeLanguage } from "@/server/actions";

export function LanguageSwitch({ lang }: { lang: Lang }) {
  return (
    <form action={changeLanguage} className="language" role="group" aria-label={dictionaryFor(lang).language}>
      <button name="lang" value="mr" lang="mr" aria-pressed={lang === "mr"}>मराठी</button>
      <button name="lang" value="en" lang="en" aria-pressed={lang === "en"}>English</button>
    </form>
  );
}
