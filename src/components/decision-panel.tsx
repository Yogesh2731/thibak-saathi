"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import type { RuleId } from "@/domain/rules";
import type { OfficerAction, OfficerStatus } from "@/domain/types";
import { dictionaryFor, type Lang } from "@/i18n";
import { decideAction } from "@/server/actions";
import { Icon } from "./icons";
import { useAi } from "./use-ai";

interface Props {
  lang: Lang;
  id: string;
  version: number;
  step: OfficerStatus;
  canReturn: boolean;
  canReject: boolean;
  problems: { id: RuleId; message: string }[];
  /** Set only when the farm must be checked before going forward. */
  inspectHref: string | null;
  /** Step 1 cannot go forward before the papers are checked. */
  papersUnchecked: boolean;
  forwardQuestion: string;
}

export function DecisionPanel(props: Props) {
  const { lang, id, version, step, problems, inspectHref } = props;
  const t = dictionaryFor(lang);
  const [action, setAction] = useState<OfficerAction>("forward");
  const [reason, setReason] = useState("");
  const [error, submit, busy] = useActionState(decideAction, null);
  const [aiDraft, setAiDraft] = useState("");
  const ai = useAi<{ text: string }>("/api/ai/reason");
  const dialog = useRef<HTMLDialogElement>(null);

  const labels: Record<OfficerAction, string> = {
    forward: t.decision.forward[step],
    return: t.decision.return[step],
    reject: t.decision.reject,
  };
  const goingAgainstRules = action === "forward" && problems.length > 0;
  const needsReason = action !== "forward" || goingAgainstRules;

  const open = (next: OfficerAction) => {
    if (next !== action) {
      setReason("");
      setAiDraft("");
    }
    setAction(next);
    dialog.current?.showModal();
  };
  const addSentence = (sentence: string) => setReason((r) => (r.includes(sentence) ? r : `${r} ${sentence}`.trim()));

  const askForDraft = async () => {
    const got = await ai.ask({ id, action, words: reason });
    if (!got) return;
    setReason(got.text);
    setAiDraft(got.text);
  };

  return (
    <>
      <div className="decide" role="group" aria-label={t.decision.title}>
        {inspectHref && <p className="decide-note">{t.decision.inspectNeeded}</p>}
        {props.papersUnchecked && <p className="decide-note">{t.decision.papersNeeded}</p>}
        {props.canReject && <button className="danger" onClick={() => open("reject")}>{labels.reject}</button>}
        {props.canReturn && <button onClick={() => open("return")}>{labels.return}</button>}
        {inspectHref
          ? <Link href={inspectHref} className="button primary">{t.decision.inspectFirst}</Link>
          : <button className="primary" onClick={() => open("forward")} disabled={props.papersUnchecked}>{labels.forward}</button>}
      </div>

      <dialog ref={dialog} aria-labelledby="decision-title">
        <form action={submit}>
          <h2 id="decision-title">{action === "forward" ? props.forwardQuestion : labels[action]}</h2>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="version" value={version} />
          <input type="hidden" name="action" value={action} />
          <input type="hidden" name="aiDraft" value={aiDraft} />
          {goingAgainstRules && (
            <>
              <p>{t.decision.warningHelp}</p>
              <ul className="open-points">{problems.map((p) => <li key={p.id}>{p.message}</li>)}</ul>
            </>
          )}
          {needsReason && (
            <>
              <label className="field">
                {goingAgainstRules ? t.decision.warningNote : t.decision.reason}
                <textarea name="reason" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} />
              </label>
              {!goingAgainstRules && <p className="hint">{t.decision.reasonHelp}</p>}
              <div className="draft">
                <button type="button" onClick={() => void askForDraft()} disabled={ai.working || (problems.length === 0 && reason.trim() === "")}>
                  <Icon name="spark" />{t.decision.aiDraft}
                </button>
                <p className="hint" role="status">
                  {ai.working ? t.ai.working : aiDraft ? t.decision.aiDraftReady : t.decision.aiDraftHelp}
                </p>
                {ai.error && <p className="error" role="alert">{t.ai.errors[ai.error]}</p>}
              </div>
              {!goingAgainstRules && problems.length > 0 && (
                <div className="sentences">
                  <p>{t.decision.useReason}</p>
                  {problems.map((p) => (
                    <button type="button" key={p.id} onClick={() => addSentence(t.suggestions[p.id])}>{t.suggestions[p.id]}</button>
                  ))}
                </div>
              )}
            </>
          )}
          {error && <p className="error" role="alert">{t.errors[error]}</p>}
          <div className="dialog-buttons">
            <button type="button" onClick={() => dialog.current?.close()}>{t.decision.cancel}</button>
            <button className={action === "reject" ? "danger solid" : "primary"} disabled={busy}>
              {busy ? t.decision.working : labels[action]}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
