/**
 * The approval steps, based on the NDKSP micro-irrigation guideline.
 * Every status change in the app goes through this table.
 */
import type { HistoryAction, OfficerAction, OfficerStatus, Role, Status } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
export const OFFICER_DAYS = 10;
export const INSTALL_DAYS = 30;

interface Move {
  to: Status;
  history: HistoryAction;
}

interface Step {
  role: Role;
  moves: Partial<Record<OfficerAction, Move>> & { forward: Move };
}

export const STEPS: Record<OfficerStatus, Step> = {
  document_check: {
    role: "assistant",
    moves: {
      forward: { to: "pre_approval", history: "recommended" },
      return: { to: "farmer_correction", history: "returned_to_farmer" },
    },
  },
  pre_approval: {
    role: "taluka",
    moves: {
      forward: { to: "farmer_installation", history: "pre_approved" },
      return: { to: "document_check", history: "returned_to_officer" },
      reject: { to: "rejected", history: "rejected" },
    },
  },
  field_check: {
    role: "deputy",
    moves: {
      forward: { to: "final_approval", history: "subsidy_recommended" },
      return: { to: "farmer_correction", history: "returned_to_farmer" },
      reject: { to: "rejected", history: "rejected" },
    },
  },
  final_approval: {
    role: "subdivision",
    moves: {
      forward: { to: "approved", history: "subsidy_approved" },
      return: { to: "field_check", history: "returned_to_officer" },
    },
  },
};

export const STEP_ORDER: OfficerStatus[] = ["document_check", "pre_approval", "field_check", "final_approval"];

export function isOfficerStatus(status: Status): status is OfficerStatus {
  return status in STEPS;
}

export function stepForRole(role: Role): OfficerStatus {
  return STEP_ORDER.find((s) => STEPS[s].role === role)!;
}

export type WorkflowError =
  | "not_your_step"
  | "action_not_allowed"
  | "reason_required"
  | "warning_note_required"
  | "inspection_required"
  | "papers_required"
  | "not_waiting_for_farmer";

export type Result<T> = { ok: true; value: T } | { ok: false; error: WorkflowError };

/** The parts of an application that a move changes. */
export interface NextState {
  status: Status;
  returnTo: OfficerStatus | null;
  dueAt: Date | null;
  pausedMs: number | null;
  corrected: boolean;
}

interface Current {
  status: Status;
  returnTo: OfficerStatus | null;
  dueAt: Date | null;
  pausedMs: number | null;
}

interface Decision {
  role: Role;
  action: OfficerAction;
  reason: string;
  /** Rules that are not satisfied. Going ahead anyway needs a written note. */
  openWarnings: number;
  inspectionDone: boolean;
  papersChecked: boolean;
  now: Date;
}

const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

export function decide(current: Current, d: Decision): Result<{ next: NextState; history: HistoryAction }> {
  if (!isOfficerStatus(current.status) || STEPS[current.status].role !== d.role) {
    return { ok: false, error: "not_your_step" };
  }
  const move = STEPS[current.status].moves[d.action];
  if (!move) return { ok: false, error: "action_not_allowed" };

  const hasReason = d.reason.trim().length >= 5;
  if (d.action !== "forward" && !hasReason) return { ok: false, error: "reason_required" };
  if (d.action === "forward") {
    if (current.status === "document_check" && !d.papersChecked) return { ok: false, error: "papers_required" };
    if (current.status === "field_check" && !d.inspectionDone) return { ok: false, error: "inspection_required" };
    if (d.openWarnings > 0 && !hasReason) return { ok: false, error: "warning_note_required" };
  }

  const next: NextState = { status: move.to, returnTo: null, dueAt: null, pausedMs: null, corrected: false };
  if (move.to === "farmer_correction") {
    next.returnTo = current.status;
    next.pausedMs = current.dueAt ? current.dueAt.getTime() - d.now.getTime() : null;
  } else if (move.to === "farmer_installation") {
    next.dueAt = addDays(d.now, INSTALL_DAYS);
  } else if (isOfficerStatus(move.to)) {
    next.dueAt = addDays(d.now, OFFICER_DAYS);
    next.corrected = d.action === "return";
  }
  return { ok: true, value: { next, history: move.history } };
}

/** The farmer sends corrected papers, or the bill after fitting the system. */
export function farmerResponds(current: Current, now: Date): Result<{ next: NextState; history: HistoryAction }> {
  if (current.status === "farmer_correction" && current.returnTo) {
    const dueAt = current.pausedMs === null ? addDays(now, OFFICER_DAYS) : new Date(now.getTime() + current.pausedMs);
    return {
      ok: true,
      value: {
        next: { status: current.returnTo, returnTo: null, dueAt, pausedMs: null, corrected: true },
        history: "farmer_corrected",
      },
    };
  }
  if (current.status === "farmer_installation") {
    return {
      ok: true,
      value: {
        next: { status: "field_check", returnTo: null, dueAt: addDays(now, OFFICER_DAYS), pausedMs: null, corrected: false },
        history: "farmer_billed",
      },
    };
  }
  return { ok: false, error: "not_waiting_for_farmer" };
}
