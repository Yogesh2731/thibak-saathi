"use client";

import { mr } from "@/i18n/mr";
import { en } from "@/i18n/en";

/** Shown in both languages, because the language choice may be what failed to load. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="login">
      <h1>{mr.errors.page}</h1>
      <p lang="en">{en.errors.page}</p>
      <button className="primary" onClick={reset}>{mr.errors.retry} / {en.errors.retry}</button>
    </main>
  );
}
