"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { ItemId } from "@/domain/types";
import { readNumber } from "@/domain/text";
import { dictionaryFor, fill, formatNumber, type Lang } from "@/i18n";
import { saveInspection, type ActionError } from "@/server/actions";
import { Icon } from "./icons";
import { drawDemoPhoto, shrinkPhoto } from "./photo";
import { VoiceNote } from "./voice-note";

interface Props {
  lang: Lang;
  id: string;
  version: number;
  survey: string;
  billed: { id: ItemId; quantity: number }[];
}

interface Draft {
  farmerPresent?: boolean;
  surveyNumberMatches?: boolean;
  systemWorks?: boolean;
  /** Kept as typed, because the officer may use Marathi or English digits. */
  counted: Partial<Record<ItemId, string>>;
  photo?: string;
  location?: { lat: number; lng: number; demo: boolean };
  note: string;
}

type YesNoField = "farmerPresent" | "surveyNumberMatches" | "systemWorks";
type Question =
  | { kind: "yesno"; field: YesNoField; text: string }
  | { kind: "count"; item: ItemId; billed: number }
  | { kind: "photo" | "location" | "note" | "review" };

const DEMO_LOCATION = { lat: 19.5, lng: 75.5, demo: true };

const readCount = (typed: string | undefined) => readNumber(typed ?? "");

export function InspectionForm({ lang, id, version, survey, billed }: Props) {
  const t = dictionaryFor(lang);
  const router = useRouter();
  const draftKey = `inspection:${id}:${version}`;
  const [draft, setDraft] = useState<Draft>({ counted: {}, note: "" });
  const [position, setPosition] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState("");
  const [locating, setLocating] = useState(false);
  const [saving, startSaving] = useTransition();

  const questions: Question[] = [
    { kind: "yesno", field: "farmerPresent", text: t.inspection.present },
    { kind: "yesno", field: "surveyNumberMatches", text: fill(t.inspection.land, { survey }) },
    ...billed.map((b) => ({ kind: "count" as const, item: b.id, billed: b.quantity })),
    { kind: "yesno", field: "systemWorks", text: t.inspection.works },
    { kind: "photo" },
    { kind: "location" },
    { kind: "note" },
    { kind: "review" },
  ];
  const question = questions[position]!;

  const answeredIn = (d: Draft, q: Question): boolean => {
    switch (q.kind) {
      case "yesno": return d[q.field] !== undefined;
      case "count": return readCount(d.counted[q.item]) !== null;
      case "photo": return Boolean(d.photo);
      case "location": return Boolean(d.location);
      case "note": return true;
      case "review": return questions.every((other) => other.kind === "review" || answeredIn(d, other));
    }
  };
  const answered = (q: Question) => answeredIn(draft, q);

  // The draft is on the phone, so it can be read only after the page opens.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const found = JSON.parse(saved) as Draft;
        const firstOpen = questions.findIndex((q) => !answeredIn(found, q));
        setDraft(found);
        setPosition(firstOpen === -1 ? questions.length - 1 : firstOpen);
      }
    } catch { /* A broken draft is ignored and the form starts empty. */ }
    setLoaded(true);
    // Runs once for each application, not again when the language changes.
  }, [draftKey]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch { /* Phone storage is full. The form still works without a draft. */ }
  }, [draft, draftKey, loaded]);

  const change = (part: Partial<Draft>) => {
    setProblem("");
    setDraft((d) => ({ ...d, ...part }));
  };
  const go = (by: number) => {
    setProblem("");
    setPosition((p) => p + by);
  };

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      change({ photo: await shrinkPhoto(file) });
    } catch {
      setProblem(t.inspection.photoBad);
    }
  };

  const findLocation = () => {
    if (!navigator.geolocation) return setProblem(t.inspection.locationBad);
    setProblem("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        change({ location: { lat: coords.latitude, lng: coords.longitude, demo: false } });
      },
      () => {
        setLocating(false);
        setProblem(t.inspection.locationBad);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  const save = () =>
    startSaving(async () => {
      const { farmerPresent, surveyNumberMatches, systemWorks, location, photo, note } = draft;
      if (farmerPresent === undefined || surveyNumberMatches === undefined || systemWorks === undefined || !location || !photo) return;
      const counted = Object.fromEntries(billed.map((b) => [b.id, readCount(draft.counted[b.id])])) as Record<ItemId, number>;
      let error: ActionError | "page" | null;
      try {
        error = await saveInspection({
          id, version, photo,
          inspection: { farmerPresent, surveyNumberMatches, systemWorks, counted, location, note },
        });
      } catch {
        error = "page"; // for example, no network on the farm: the draft stays on the phone
      }
      if (error) return setProblem(t.errors[error]);
      localStorage.removeItem(draftKey);
      router.push(`/applications/${id}`);
    });

  const yesNo = (value: boolean | undefined) => (value === undefined ? "" : value ? t.inspection.yes : t.inspection.no);

  const comparison = (item: ItemId, billedCount: number) => {
    const count = readCount(draft.counted[item]);
    if (count === null) return null;
    const values = { n: formatNumber(lang, Math.abs(count - billedCount)), unit: t.items[item].unit };
    if (count < billedCount) return <p className="compare-short" role="status"><Icon name="alert" />{fill(t.inspection.less, values)}</p>;
    return <p className="compare-ok" role="status"><Icon name="check" />{count > billedCount ? fill(t.inspection.more, values) : t.inspection.equal}</p>;
  };

  return (
    <div className="inspect">
      <p className="hint">
        {fill(t.inspection.question, { n: formatNumber(lang, position + 1), total: formatNumber(lang, questions.length) })}
      </p>
      <progress value={position + 1} max={questions.length} aria-hidden="true" />

      {question.kind === "yesno" && (
        <fieldset>
          <legend>{question.text}</legend>
          <div className="yes-no">
            {[true, false].map((value) => (
              <button key={String(value)} type="button" aria-pressed={draft[question.field] === value}
                onClick={() => change({ [question.field]: value })}>
                {value ? t.inspection.yes : t.inspection.no}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {question.kind === "count" && (
        <div key={question.item}>
          <label className="question" htmlFor="count">{fill(t.inspection.count, { item: t.items[question.item].name })}</label>
          <div className="count-row">
            <p><span>{t.inspection.billed}</span><strong>{formatNumber(lang, question.billed)}</strong>{t.items[question.item].unit}</p>
            <p>
              <span>{t.inspection.counted}</span>
              <input id="count" inputMode="decimal" autoComplete="off" value={draft.counted[question.item] ?? ""}
                onChange={(e) => change({ counted: { ...draft.counted, [question.item]: e.target.value } })} />
              {t.items[question.item].unit}
            </p>
          </div>
          {comparison(question.item, question.billed)}
        </div>
      )}

      {question.kind === "photo" && (
        <div>
          <p className="question">{t.inspection.photo}</p>
          {draft.photo && <img src={draft.photo} alt="" className="preview" />}
          <label className="button file">
            {t.inspection.takePhoto}
            <input type="file" accept="image/*" capture="environment" onChange={(e) => void choosePhoto(e.target.files?.[0])} />
          </label>
          <button type="button" className="quiet" onClick={() => change({ photo: drawDemoPhoto() })}>{t.inspection.demoPhoto}</button>
        </div>
      )}

      {question.kind === "location" && (
        <div>
          <p className="question">{t.inspection.location}</p>
          {draft.location && (
            <p className="compare-ok" role="status">
              <Icon name="check" />
              {t.inspection.locationSaved}: {draft.location.lat.toFixed(5)}, {draft.location.lng.toFixed(5)}{" "}
              {draft.location.demo && `(${t.inspection.demoValue})`}
            </p>
          )}
          <button type="button" onClick={findLocation} disabled={locating}>
            {locating ? t.inspection.locating : t.inspection.getLocation}
          </button>
          <button type="button" className="quiet" onClick={() => change({ location: DEMO_LOCATION })}>{t.inspection.demoLocation}</button>
        </div>
      )}

      {question.kind === "note" && (
        <div>
          <label className="question" htmlFor="note">{t.inspection.note}</label>
          <p className="hint">{t.inspection.noteHelp}</p>
          <VoiceNote lang={lang} onText={(said) => setDraft((d) => ({ ...d, note: `${d.note} ${said}`.trim() }))} />
          <textarea id="note" rows={5} value={draft.note} onChange={(e) => change({ note: e.target.value })} />
        </div>
      )}

      {question.kind === "review" && (
        <div>
          <p className="question">{t.inspection.review}</p>
          <dl className="review">
            {questions.map((q, i) => {
              if (q.kind === "review") return null;
              const [label, value] =
                q.kind === "yesno" ? [q.text, yesNo(draft[q.field])]
                : q.kind === "count" ? [
                    `${t.items[q.item].name} (${t.inspection.billed}: ${formatNumber(lang, q.billed)})`,
                    readCount(draft.counted[q.item]) === null ? "" : `${formatNumber(lang, readCount(draft.counted[q.item])!)} ${t.items[q.item].unit}`,
                  ]
                : q.kind === "note" ? [t.inspection.noteTitle, draft.note || "–"]
                : [t.inspection[q.kind], answered(q) ? "✓" : ""];
              return (
                <div key={i}>
                  <dt>{label}</dt>
                  <dd><button type="button" className="quiet" onClick={() => setPosition(i)}>{value || t.papers.missing}</button></dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}

      {problem && <p className="error" role="alert">{problem}</p>}
      <p className="hint">{t.inspection.draft}</p>
      <div className="decide">
        {position > 0 && <button type="button" onClick={() => go(-1)}>{t.inspection.previous}</button>}
        {question.kind === "review" ? (
          <button type="button" className="primary" onClick={save} disabled={saving || !answered(question)}>
            {saving ? t.decision.working : t.inspection.submit}
          </button>
        ) : (
          <button type="button" className="primary" onClick={() => go(1)} disabled={!answered(question)}>{t.inspection.next}</button>
        )}
      </div>
    </div>
  );
}
