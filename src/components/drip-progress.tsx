import type { Application } from "@/domain/types";
import { STEP_ORDER, isOfficerStatus } from "@/domain/workflow";
import { dictionaryFor, type Lang } from "@/i18n";

/** How many of the four steps are finished. */
function finishedSteps(app: Application): number {
  if (app.status === "approved") return STEP_ORDER.length;
  if (isOfficerStatus(app.status)) return STEP_ORDER.indexOf(app.status);
  if (app.status === "farmer_installation") return 2;
  if (app.returnTo) return STEP_ORDER.indexOf(app.returnTo);
  return app.bill ? 2 : 1; // rejected at step 3 or step 2
}

/** The four steps drawn as a drip line: each finished step is a filled drop. */
export function DripProgress({ lang, app }: { lang: Lang; app: Application }) {
  const t = dictionaryFor(lang);
  const finished = finishedSteps(app);
  return (
    <ol className="drip" aria-label={t.detail.progress}>
      {STEP_ORDER.map((step, i) => {
        const state = i < finished ? "done" : app.status === step ? "now" : "next";
        const word = { done: t.detail.stepDone, now: t.detail.stepNow, next: t.detail.stepNext }[state];
        return (
          <li key={step} className={`drip-${state}`} aria-current={state === "now" ? "step" : undefined}>
            <svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 2C8 9 3 13 3 19a9 9 0 0 0 18 0C21 13 16 9 12 2Z" /></svg>
            <span className="drip-name">{t.steps[step]}</span>
            {(state !== "next" || app.status !== "rejected") && <span className="drip-state">{word}</span>}
          </li>
        );
      })}
    </ol>
  );
}
