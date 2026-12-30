"use client";

import { useState } from "react";
import type { AiAnswer } from "@/ai/answers";
import type { Summary } from "@/ai/write";
import { dictionaryFor, type Lang } from "@/i18n";
import { rateSummary } from "@/server/actions";
import { AiSource } from "./ai-source";
import { Icon } from "./icons";
import { useAi } from "./use-ai";

export function AiSummary({ lang, id }: { lang: Lang; id: string }) {
  const t = dictionaryFor(lang).ai;
  const [answer, setAnswer] = useState<AiAnswer<Summary> | null>(null);
  const [rated, setRated] = useState(false);
  const { ask, working, error } = useAi<AiAnswer<Summary>>("/api/ai/summary");

  const make = async () => {
    const got = await ask({ id, fresh: answer !== null });
    if (!got) return;
    setAnswer(got);
    setRated(false);
  };
  const rate = (isRight: boolean) => {
    setRated(true);
    void rateSummary(id, isRight).catch(() => setRated(false));
  };

  return (
    <section className="ai-box">
      <h2><Icon name="spark" />{t.summaryTitle}</h2>
      {answer && (
        <>
          <p>{answer.output.summary}</p>
          {answer.output.attention.length > 0 && (
            <div>
              <h3>{t.attention}</h3>
              <ul className="open-points">{answer.output.attention.map((point) => <li key={point}>{point}</li>)}</ul>
            </div>
          )}
          <AiSource lang={lang} answer={answer} />
          <div className="rate">
            {rated ? <p role="status">{t.thanks}</p> : (
              <>
                <p>{t.isRight}</p>
                <button type="button" onClick={() => rate(true)}><Icon name="check" />{t.right}</button>
                <button type="button" onClick={() => rate(false)}><Icon name="cross" />{t.wrong}</button>
              </>
            )}
          </div>
        </>
      )}
      <div role="status">
        {working && <p className="working">{t.working}</p>}
        {error && <p className="error">{t.errors[error]}</p>}
      </div>
      <button type="button" className={answer ? "quiet" : undefined} onClick={() => void make()} disabled={working}>
        {answer ? t.refresh : t.makeSummary}
      </button>
    </section>
  );
}
