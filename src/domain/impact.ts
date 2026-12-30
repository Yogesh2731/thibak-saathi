/**
 * The impact measures, worked out only from the history that the app keeps anyway.
 * They describe steps, never single officers.
 */
import { daysUntil } from "./dates";
import type { Application, HistoryAction, OfficerStatus, ReadingField, Status } from "./types";
import { OFFICER_DAYS, STEP_ORDER, isOfficerStatus } from "./workflow";

const DAY_MS = 24 * 60 * 60 * 1000;
const FIELDS_PER_CHECK = 6;

/** An AI answer that the officer changed while matching it with the paper. */
export interface AiCorrection {
  field: ReadingField;
  ai: string;
  officer: string;
  /** True when AI had given its answer without any doubt. These are the risky ones. */
  sure?: boolean;
}

export interface ImpactEvent {
  applicationId: string;
  at: Date;
  action: HistoryAction;
  from: Status;
  to: Status;
  details: { aiReading?: AiCorrection[]; checkSeconds?: number; aiDraft?: "kept" | "edited" };
}

export interface StepTime {
  step: OfficerStatus;
  decisions: number;
  /** Null when nothing has been decided at this step yet. */
  medianDays: number | null;
  onTime: number;
  overdueNow: number;
}

export interface Impact {
  steps: StepTime[];
  /** Officer days from application to final approval, without the farmer's own time. */
  approved: { count: number; medianDays: number | null };
  returns: { checked: number; once: number; moreThanOnce: number; byNextOfficer: number };
  paperChecks: {
    withAi: number;
    aiFields: number;
    corrected: number;
    correctedWhenSure: number;
    minutesWithAi: number | null;
    minutesByHand: number | null;
  };
  drafts: { kept: number; edited: number };
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

interface Turn {
  step: OfficerStatus;
  days: number;
  onTime: boolean;
}

/**
 * One turn lasts from the day an officer gets an application until they send it on.
 * It includes both visits when the farmer had to correct papers, but not the wait between them.
 */
function turnsOf(events: ImpactEvent[]): Turn[] {
  const turns: Turn[] = [];
  let open: { step: OfficerStatus; ms: number; since: Date } | null = null;
  for (const e of events) {
    if (e.action !== "submitted" && e.from === e.to) continue; // work inside a step
    if (open && e.from === open.step) {
      open.ms += e.at.getTime() - open.since.getTime();
      if (e.to !== "farmer_correction") {
        const due = new Date(e.at.getTime() + OFFICER_DAYS * DAY_MS - open.ms);
        turns.push({ step: open.step, days: open.ms / DAY_MS, onTime: daysUntil(due, e.at) >= 0 });
        open = null;
      }
    }
    if (isOfficerStatus(e.to)) {
      if (open && e.action === "farmer_corrected") open.since = e.at;
      else open = { step: e.to, ms: 0, since: e.at };
    }
  }
  return turns;
}

/** Events must be in the order in which they happened. */
export function measureImpact(events: ImpactEvent[], apps: Pick<Application, "status" | "dueAt">[], now: Date): Impact {
  const byApplication = new Map<string, ImpactEvent[]>();
  for (const e of events) byApplication.set(e.applicationId, [...(byApplication.get(e.applicationId) ?? []), e]);
  const histories = [...byApplication.values()];
  const turns = histories.flatMap(turnsOf);

  const approvedDays = histories
    .filter((h) => h.some((e) => e.to === "approved"))
    .map((h) => turnsOf(h).reduce((sum, turn) => sum + turn.days, 0));

  const checked = histories.filter((h) => h.some((e) => e.from === "document_check" && e.to !== e.from));
  const farmerReturns = checked.map((h) => h.filter((e) => e.to === "farmer_correction").length);

  const checks = events.filter((e) => e.action === "papers_checked");
  const aiChecks = checks.filter((e) => e.details.aiReading);
  const corrections = aiChecks.flatMap((e) => e.details.aiReading!);
  const minutes = (list: ImpactEvent[]) =>
    median(list.flatMap((e) => (e.details.checkSeconds === undefined ? [] : [e.details.checkSeconds / 60])));
  const drafts = (kind: "kept" | "edited") => events.filter((e) => e.details.aiDraft === kind).length;

  return {
    steps: STEP_ORDER.map((step) => {
      const mine = turns.filter((turn) => turn.step === step);
      return {
        step,
        decisions: mine.length,
        medianDays: median(mine.map((turn) => turn.days)),
        onTime: mine.filter((turn) => turn.onTime).length,
        overdueNow: apps.filter((a) => a.status === step && a.dueAt && daysUntil(a.dueAt, now) < 0).length,
      };
    }),
    approved: { count: approvedDays.length, medianDays: median(approvedDays) },
    returns: {
      checked: checked.length,
      once: farmerReturns.filter((n) => n === 1).length,
      moreThanOnce: farmerReturns.filter((n) => n > 1).length,
      byNextOfficer: histories.filter((h) => h.some((e) => e.action === "returned_to_officer")).length,
    },
    paperChecks: {
      withAi: aiChecks.length,
      aiFields: aiChecks.length * FIELDS_PER_CHECK,
      corrected: corrections.length,
      correctedWhenSure: corrections.filter((c) => c.sure).length,
      minutesWithAi: minutes(aiChecks),
      minutesByHand: minutes(checks.filter((e) => !e.details.aiReading)),
    },
    drafts: { kept: drafts("kept"), edited: drafts("edited") },
  };
}
