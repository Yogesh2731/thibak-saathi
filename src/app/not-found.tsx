import Link from "next/link";
import { dictionaryFor } from "@/i18n";
import { currentLang } from "@/server/session";

export default async function NotFound() {
  const t = dictionaryFor(await currentLang());
  return (
    <main className="login">
      <h1>{t.errors.not_found}</h1>
      <Link href="/" className="button primary">{t.back}</Link>
    </main>
  );
}
