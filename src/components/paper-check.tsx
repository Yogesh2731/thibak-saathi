"use client";

import { useState, useTransition } from "react";
import type { AiAnswer } from "@/ai/answers";
import type { FieldStatus, PaperAnswer } from "@/ai/read-papers";
import { tidy } from "@/domain/text";
import type { PaperReadings, ReadingField, ScannedPaper } from "@/domain/types";
import { dictionaryFor, fill, formatNumber, type Lang } from "@/i18n";
import { saveReadings, type ActionError } from "@/server/actions";
import { AiSource } from "./ai-source";
import { Icon } from "./icons";
import { useAi } from "./use-ai";
import { useVisibleSeconds } from "./use-visible-seconds";

const PAPERS: { paper: ScannedPaper; fields: ReadingField[] }[] = [
  { paper: "land_record", fields: ["land_name", "land_survey", "land_area"] },
  { paper: "quotation", fields: ["quote_name", "quote_survey", "quote_gst"] },
];
const ALL_FIELDS = PAPERS.flatMap((p) => p.fields);

interface Entry {
  value: string;
  unreadable: boolean;
  /** Null when the officer typed the answer. */
  ai: FieldStatus | null;
  /** The officer has matched an AI answer with the paper. */
  matched: boolean;
}

interface Props {
  lang: Lang;
  id: string;
  version: number;
  form: { name: string; survey: string };
  readings: PaperReadings | null;
}

export function PaperCheck({ lang, id, version, form, readings }: Props) {
  const t = dictionaryFor(lang);
  const [entries, setEntries] = useState<Record<ReadingField, Entry>>(
    () =>
      Object.fromEntries(
        ALL_FIELDS.map((f) => [
          f,
          { value: readings?.values[f] ?? "", unreadable: readings?.unreadable.includes(f) ?? false, ai: null, matched: false },
        ]),
      ) as Record<ReadingField, Entry>,
  );
  const [answer, setAnswer] = useState<AiAnswer<PaperAnswer> | null>(null);
  const { ask, working, error: aiError } = useAi<AiAnswer<PaperAnswer>>("/api/ai/papers");
  const [saveError, setSaveError] = useState<ActionError | "page" | null>(null);
  const [saving, startSaving] = useTransition();
  const visibleSeconds = useVisibleSeconds();

  const change = (field: ReadingField, part: Partial<Entry>) =>
    setEntries((all) => ({ ...all, [field]: { ...all[field], ...part } }));

  const askAi = async () => {
    const got = await ask({ id, fresh: answer !== null });
    if (!got) return;
    setAnswer(got);
    // Whatever the officer has already typed is never overwritten.
    setEntries((all) => {
      const next = { ...all };
      for (const f of ALL_FIELDS) {
        const typed = all[f].ai === null && (all[f].value !== "" || all[f].unreadable);
        if (typed) continue;
        const { value, status } = got.output[f];
        next[f] = { value, unreadable: status === "unreadable", ai: status, matched: false };
      }
      return next;
    });
  };

  const isDone = (field: ReadingField) => {
    const e = entries[field];
    if (e.ai !== null && !e.matched) return false;
    return e.unreadable || e.value.trim() !== "" || field === "quote_gst";
  };
  const remaining = ALL_FIELDS.filter((f) => !isDone(f)).length;

  const save = () =>
    startSaving(async () => {
      try {
        const values = Object.fromEntries(ALL_FIELDS.map((f) => [f, entries[f].value]));
        const unreadable = ALL_FIELDS.filter((f) => entries[f].unreadable);
        // Only a first check is timed. A second look is a different kind of work.
        const seconds = readings === null ? visibleSeconds() : null;
        setSaveError(await saveReadings({ id, version, values, unreadable, usedAi: answer !== null, seconds }));
      } catch {
        setSaveError("page");
      }
    });

  const formValue = (field: ReadingField) =>
    field.endsWith("_name") ? form.name : field.endsWith("_survey") ? form.survey : null;

  return (
    <div className="reading">
      <p>{t.reading.intro}</p>
      <button type="button" onClick={() => void askAi()} disabled={working}>
        <Icon name="spark" />{answer ? t.reading.askAgain : t.reading.askAi}
      </button>
      <div role="status">
        {working && <p className="working">{t.ai.working}</p>}
        {aiError && <p className="error">{t.ai.errors[aiError]}</p>}
        {answer && !working && <AiSource lang={lang} answer={answer} />}
      </div>

      {PAPERS.map(({ paper, fields }) => (
        <fieldset key={paper} className="reading-paper">
          <legend>{t.papers[paper]}</legend>
          <a href={`/api/papers/${id}/${paper}?v=${version}`} target="_blank" rel="noreferrer">
            <img src={`/api/papers/${id}/${paper}?v=${version}`} alt={t.papers[paper]} />
            {t.reading.enlarge}
          </a>
          <div className="reading-fields">
            {fields.map((field) => {
              const e = entries[field];
              const expected = formValue(field);
              const differs = expected !== null && e.value.trim() !== "" && tidy(e.value) !== tidy(expected);
              return (
                <div key={field} className="reading-field">
                  <label htmlFor={field}>{t.reading.fields[field]}</label>
                  {field === "quote_gst" && <p className="hint">{t.reading.gstHelp}</p>}
                  <input id={field} lang="mr" value={e.value} disabled={e.unreadable} autoComplete="off" maxLength={120}
                    onChange={(ev) => change(field, { value: ev.target.value, matched: e.ai !== null })} />
                  {e.ai && <p className={e.ai === "clear" ? "ai-read" : "ai-read ai-doubt"}><Icon name="spark" />{t.reading.status[e.ai]}</p>}
                  {differs && <p className="ai-doubt"><Icon name="alert" />{fill(t.reading.differsFromForm, { value: expected })}</p>}
                  <div className="ticks">
                    {e.ai && (
                      <label><input type="checkbox" checked={e.matched} onChange={(ev) => change(field, { matched: ev.target.checked })} />{t.reading.matches}</label>
                    )}
                    <label>
                      <input type="checkbox" checked={e.unreadable}
                        onChange={(ev) => change(field, { unreadable: ev.target.checked, value: "", matched: e.ai !== null })} />
                      {t.reading.cannotRead}
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}

      {saveError && <p className="error" role="alert">{t.errors[saveError]}</p>}
      {remaining > 0 && <p className="hint">{fill(t.reading.remaining, { n: formatNumber(lang, remaining) })}</p>}
      <button type="button" className="primary" onClick={save} disabled={saving || remaining > 0}>
        {saving ? t.decision.working : t.reading.save}
      </button>
    </div>
  );
}
