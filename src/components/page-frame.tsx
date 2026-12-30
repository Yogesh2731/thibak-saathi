import Link from "next/link";
import type { ReactNode } from "react";
import { dictionaryFor, type Lang } from "@/i18n";
import { logout } from "@/server/actions";
import type { SignedInOfficer } from "@/server/session";
import { LanguageSwitch } from "./language-switch";

export function PageFrame({ lang, officer, children }: { lang: Lang; officer: SignedInOfficer; children: ReactNode }) {
  const t = dictionaryFor(lang);
  return (
    <>
      <p className="demo-strip">{t.demoNotice}</p>
      <header className="top">
        <Link href="/" className="brand">{t.appName}</Link>
        <p className="who">
          <strong>{lang === "en" ? officer.nameEn : officer.nameMr}</strong>
          <span>{t.roles[officer.role]}</span>
        </p>
        <LanguageSwitch lang={lang} />
        <form action={logout}><button className="quiet">{t.logout}</button></form>
      </header>
      <main>{children}</main>
    </>
  );
}
