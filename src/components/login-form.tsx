"use client";

import { useActionState } from "react";
import type { Role } from "@/domain/types";
import { dictionaryFor, type Lang } from "@/i18n";
import { login } from "@/server/actions";

interface Props {
  lang: Lang;
  officers: { id: string; role: Role; nameMr: string; nameEn: string }[];
}

export function LoginForm({ lang, officers }: Props) {
  const t = dictionaryFor(lang);
  const [error, submit, busy] = useActionState(login, null);
  return (
    <form action={submit}>
      <fieldset>
        <legend>{t.login.who}</legend>
        {officers.map((o) => (
          <label key={o.id} className="choice">
            <input type="radio" name="user" value={o.id} required />
            <span>
              <strong>{t.roles[o.role]}</strong>
              <small>{lang === "en" ? o.nameEn : o.nameMr}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        {t.login.password}
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      {error && <p className="error" role="alert">{t.login[error]}</p>}
      <button className="primary wide" disabled={busy}>{busy ? t.decision.working : t.login.submit}</button>
    </form>
  );
}
