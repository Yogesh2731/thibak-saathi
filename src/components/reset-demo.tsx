"use client";

import { dictionaryFor, type Lang } from "@/i18n";
import { resetDemoAction } from "@/server/actions";

export function ResetDemo({ lang }: { lang: Lang }) {
  const t = dictionaryFor(lang).queue;
  return (
    <form
      action={resetDemoAction}
      className="reset"
      onSubmit={(e) => { if (!confirm(t.resetConfirm)) e.preventDefault(); }}
    >
      <button className="quiet">{t.reset}</button>
    </form>
  );
}
