import { randomUUID } from "node:crypto";
import type { AiCorrection, ImpactEvent } from "@/domain/impact";
import { checkRules, type RuleId } from "@/domain/rules";
import { estimateSubsidy } from "@/domain/subsidy";
import type {
  Application, HistoryAction, Inspection, OfficerAction, PaperReadings, Role, Status,
} from "@/domain/types";
import { decide, farmerResponds, type NextState, type WorkflowError } from "@/domain/workflow";
import { farmerBill, farmerCorrection, type PaperChange } from "./demo-farmer";
import type { Db } from "./db";

type WorkflowFields =
  | "id" | "status" | "returnTo" | "dueAt" | "pausedMs" | "corrected" | "preApprovedAt" | "approvedAmount" | "version";
export type Papers = Omit<Application, WorkflowFields>;

interface ApplicationRow {
  id: string;
  status: Status;
  return_to: Application["returnTo"];
  due_at: Date | null;
  paused_ms: number | null;
  corrected: boolean;
  pre_approved_at: Date | null;
  approved_amount: number | null;
  version: number;
  papers: Papers;
}

const toApplication = (row: ApplicationRow): Application => ({
  ...row.papers,
  id: row.id,
  status: row.status,
  returnTo: row.return_to,
  dueAt: row.due_at,
  pausedMs: row.paused_ms,
  corrected: row.corrected,
  preApprovedAt: row.pre_approved_at,
  approvedAmount: row.approved_amount,
  version: row.version,
});

function toPapers(app: Application): Papers {
  const { id, status, returnTo, dueAt, pausedMs, corrected, preApprovedAt, approvedAmount, version, ...papers } = app;
  return papers;
}

export interface HistoryDetails {
  /** Rules that were not satisfied when the officer went ahead. */
  openRules?: RuleId[];
  amount?: number;
  changes?: PaperChange[];
  /** Set only when AI read the papers first: the answers that the officer changed. */
  aiReading?: AiCorrection[];
  /** How long the officer had the first paper check open. */
  checkSeconds?: number;
  /** Set when the reason started as an AI draft. */
  aiDraft?: "kept" | "edited";
  /** True when the demo button stood in for the farmer. */
  demoFarmer?: boolean;
}

export interface HistoryEntry {
  id: number;
  at: Date;
  actor: { role: Role; nameMr: string; nameEn: string } | null;
  action: HistoryAction;
  from: Status;
  to: Status;
  reason: string;
  details: HistoryDetails;
}

export async function listApplications(db: Db): Promise<Application[]> {
  return (await db.query<ApplicationRow>("select * from applications")).map(toApplication);
}

export async function getApplication(db: Db, id: string): Promise<Application | null> {
  const [row] = await db.query<ApplicationRow>("select * from applications where id = $1", [id]);
  return row ? toApplication(row) : null;
}

export async function getHistory(db: Db, applicationId: string): Promise<HistoryEntry[]> {
  const rows = await db.query<{
    id: number; at: Date; action: HistoryAction; from_status: Status; to_status: Status; reason: string;
    details: HistoryDetails; role: Role | null; name_mr: string | null; name_en: string | null;
  }>(
    `select h.id, h.at, h.action, h.from_status, h.to_status, h.reason, h.details, u.role, u.name_mr, u.name_en
     from history h left join users u on u.id = h.actor_id
     where h.application_id = $1 order by h.id desc`,
    [applicationId],
  );
  return rows.map((r) => ({
    id: r.id,
    at: r.at,
    actor: r.role ? { role: r.role, nameMr: r.name_mr!, nameEn: r.name_en! } : null,
    action: r.action,
    from: r.from_status,
    to: r.to_status,
    reason: r.reason,
    details: r.details,
  }));
}

/** Every step of every application, oldest first, for the impact page. */
export function listImpactEvents(db: Db): Promise<ImpactEvent[]> {
  return db.query<ImpactEvent>(
    `select application_id as "applicationId", at, action, from_status as "from", to_status as "to", details
     from history order by id`,
  );
}

/** Each officer's latest opinion on each summary. */
export async function countSummaryRatings(db: Db): Promise<{ right: number; wrong: number }> {
  const [row] = await db.query<{ right: number; wrong: number }>(
    `select count(*) filter (where is_right)::int as "right", count(*) filter (where not is_right)::int as "wrong"
     from (select distinct on (application_id, officer_id) is_right from ai_feedback
           order by application_id, officer_id, id desc) latest`,
  );
  return row!;
}

export async function getPhoto(db: Db, id: string): Promise<string | null> {
  const [row] = await db.query<{ image: string }>("select image from photos where id = $1", [id]);
  return row?.image ?? null;
}

export type ChangeError = WorkflowError | "not_found" | "changed_by_someone";
export type ChangeResult = { ok: true; app: Application } | { ok: false; error: ChangeError };

export interface Officer {
  id: string;
  role: Role;
}

interface NewHistory {
  actorId: string | null;
  action: HistoryAction;
  from: Status;
  reason?: string;
  details?: HistoryDetails;
}

/** Locks the row, so two officers pressing buttons together cannot both succeed. */
async function lock(tx: Db, id: string, version: number): Promise<ChangeResult> {
  const [row] = await tx.query<ApplicationRow>("select * from applications where id = $1 for update", [id]);
  if (!row) return { ok: false, error: "not_found" };
  if (row.version !== version) return { ok: false, error: "changed_by_someone" };
  return { ok: true, app: toApplication(row) };
}

async function save(tx: Db, app: Application, entry: NewHistory, now: Date): Promise<ChangeResult> {
  await tx.query(
    `update applications set status = $2, return_to = $3, due_at = $4, paused_ms = $5, corrected = $6,
       pre_approved_at = $7, approved_amount = $8, papers = $9, version = version + 1 where id = $1`,
    [app.id, app.status, app.returnTo, app.dueAt, app.pausedMs, app.corrected, app.preApprovedAt,
      app.approvedAmount, JSON.stringify(toPapers(app))],
  );
  await tx.query(
    `insert into history (application_id, at, actor_id, action, from_status, to_status, reason, details)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [app.id, now, entry.actorId, entry.action, entry.from, app.status, entry.reason ?? "",
      JSON.stringify(entry.details ?? {})],
  );
  return { ok: true, app: { ...app, version: app.version + 1 } };
}

const withState = (app: Application, next: NextState): Application => ({ ...app, ...next });

export async function submitApplication(tx: Db, app: Application, now: Date): Promise<void> {
  await tx.query("insert into applications (id, status, due_at, papers, version) values ($1, $2, $3, $4, 0)", [
    app.id, app.status, app.dueAt, JSON.stringify(toPapers(app)),
  ]);
  await save(tx, app, { actorId: null, action: "submitted", from: app.status }, now);
}

export async function decideApplication(
  tx: Db,
  officer: Officer,
  input: { id: string; version: number; action: OfficerAction; reason: string; aiDraft?: string },
  now: Date,
): Promise<ChangeResult> {
  const locked = await lock(tx, input.id, input.version);
  if (!locked.ok) return locked;
  const app = locked.app;
  const openRules = checkRules(app, now).filter((r) => !r.ok).map((r) => r.id);

  const decision = decide(app, {
    role: officer.role,
    action: input.action,
    reason: input.reason,
    openWarnings: openRules.length,
    inspectionDone: app.inspection !== null,
    papersChecked: app.readings !== null,
    now,
  });
  if (!decision.ok) return decision;

  const { next, history } = decision.value;
  const changed = withState(app, next);
  const details: HistoryDetails = {};
  if (input.action === "forward" && openRules.length > 0) details.openRules = openRules;
  if (input.aiDraft) details.aiDraft = input.aiDraft.trim() === input.reason.trim() ? "kept" : "edited";
  if (history === "pre_approved") changed.preApprovedAt = now;
  if (history === "subsidy_recommended") details.amount = estimateSubsidy(app).amount;
  if (history === "subsidy_approved") {
    changed.approvedAmount = estimateSubsidy(app).amount;
    details.amount = changed.approvedAmount;
  }
  // The farm must be checked again after the farmer or the last officer asks for a change.
  if (app.status !== "field_check" && next.status === "field_check") changed.inspection = null;

  return save(
    tx,
    changed,
    { actorId: officer.id, action: history, from: app.status, reason: input.reason.trim(), details },
    now,
  );
}

export async function recordReadings(
  tx: Db,
  officer: Officer,
  input: { id: string; version: number; readings: PaperReadings } & Pick<HistoryDetails, "aiReading" | "checkSeconds">,
  now: Date,
): Promise<ChangeResult> {
  const locked = await lock(tx, input.id, input.version);
  if (!locked.ok) return locked;
  const app = locked.app;
  if (app.status !== "document_check" || officer.role !== "assistant") return { ok: false, error: "not_your_step" };
  return save(
    tx,
    { ...app, readings: input.readings },
    {
      actorId: officer.id,
      action: "papers_checked",
      from: app.status,
      details: {
        ...(input.aiReading && { aiReading: input.aiReading }),
        ...(input.checkSeconds !== undefined && { checkSeconds: input.checkSeconds }),
      },
    },
    now,
  );
}

export async function recordInspection(
  tx: Db,
  officer: Officer,
  input: { id: string; version: number; inspection: Omit<Inspection, "photoId">; photo: string },
  now: Date,
): Promise<ChangeResult> {
  const locked = await lock(tx, input.id, input.version);
  if (!locked.ok) return locked;
  const app = locked.app;
  if (app.status !== "field_check" || officer.role !== "deputy") return { ok: false, error: "not_your_step" };

  const photoId = randomUUID();
  await tx.query("insert into photos (id, application_id, image) values ($1, $2, $3)", [photoId, app.id, input.photo]);
  return save(
    tx,
    { ...app, inspection: { ...input.inspection, photoId } },
    { actorId: officer.id, action: "inspection_recorded", from: app.status, reason: input.inspection.note },
    now,
  );
}

/** Stands in for the farmer, who has no login in this demo. */
export async function demoFarmerResponds(
  tx: Db,
  input: { id: string; version: number },
  now: Date,
): Promise<ChangeResult> {
  const locked = await lock(tx, input.id, input.version);
  if (!locked.ok) return locked;
  const app = locked.app;
  const response = farmerResponds(app, now);
  if (!response.ok) return response;

  const { next, history } = response.value;
  const { app: withPapers, changes } =
    history === "farmer_billed" ? { app: farmerBill(app, now), changes: [] } : farmerCorrection(app, now);
  return save(
    tx,
    withState(withPapers, next),
    { actorId: null, action: history, from: app.status, details: { changes, demoFarmer: true } },
    now,
  );
}
