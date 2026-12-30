"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Inspection, OfficerAction } from "@/domain/types";
import { findSaved, papersKey } from "@/ai/answers";
import type { PaperAnswer } from "@/ai/read-papers";
import { tidy } from "@/domain/text";
import {
  decideApplication, demoFarmerResponds, getApplication, recordInspection, recordReadings,
  type ChangeError, type HistoryDetails,
} from "./applications";
import { getDb } from "./db";
import { parseInspection } from "./inspection-input";
import { READING_FIELDS, parseCheckSeconds, parseReadings } from "./readings-input";
import { passwordMatches } from "./password";
import { resetDemo } from "./seed";
import { endSession, requireOfficer, saveLang, startSession } from "./session";

export type LoginError = "wrong" | "choose";
export type ActionError = ChangeError | "bad_input";

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export async function login(_: LoginError | null, form: FormData): Promise<LoginError | null> {
  const userId = text(form, "user");
  if (!userId) return "choose";
  const db = await getDb();
  const [user] = await db.query<{ password_hash: string }>("select password_hash from users where id = $1", [userId]);
  if (!user || !passwordMatches(text(form, "password"), user.password_hash)) return "wrong";
  await startSession(userId);
  redirect("/");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function changeLanguage(form: FormData): Promise<void> {
  await saveLang(text(form, "lang") === "en" ? "en" : "mr");
  revalidatePath("/", "layout");
}

const ACTIONS: OfficerAction[] = ["forward", "return", "reject"];

export async function decideAction(_: ActionError | null, form: FormData): Promise<ActionError | null> {
  const officer = await requireOfficer();
  const id = text(form, "id");
  const action = ACTIONS.find((a) => a === text(form, "action"));
  const reason = text(form, "reason").slice(0, 2000);
  const aiDraft = text(form, "aiDraft").slice(0, 2000);
  if (!action) return "bad_input";

  const db = await getDb();
  const result = await db.transaction((tx) =>
    decideApplication(tx, officer, { id, version: Number(text(form, "version")), action, reason, aiDraft }, new Date()),
  );
  if (!result.ok) return result.error;
  revalidatePath("/", "layout");
  redirect(`/?done=${encodeURIComponent(id)}`);
}

export async function farmerRespondsAction(_: ActionError | null, form: FormData): Promise<ActionError | null> {
  await requireOfficer();
  const db = await getDb();
  const result = await db.transaction((tx) =>
    demoFarmerResponds(tx, { id: text(form, "id"), version: Number(text(form, "version")) }, new Date()),
  );
  if (!result.ok) return result.error;
  revalidatePath("/", "layout");
  return null;
}

export async function saveReadings(input: {
  id: string;
  version: number;
  values: Record<string, string>;
  unreadable: string[];
  usedAi: boolean;
  seconds: number | null;
}): Promise<ActionError | null> {
  const officer = await requireOfficer();
  const db = await getDb();
  const app = await getApplication(db, String(input?.id));
  if (!app) return "not_found";
  const readings = parseReadings(input);
  if (!readings) return "bad_input";

  // The AI's side comes from our own store, so the history cannot be told a different story.
  const ai = input.usedAi === true ? await findSaved<PaperAnswer>(db, papersKey(app)) : null;
  const aiReading: HistoryDetails["aiReading"] = ai
    ? READING_FIELDS.filter((f) => tidy(ai.output[f].value) !== tidy(readings.values[f]))
        .map((field) => ({
          field,
          ai: ai.output[field].value,
          officer: readings.values[field],
          sure: ai.output[field].status === "clear" || ai.output[field].status === "missing",
        }))
    : undefined;
  const checkSeconds = parseCheckSeconds(input.seconds);

  const result = await db.transaction((tx) =>
    recordReadings(tx, officer, { id: app.id, version: Number(input.version), readings, aiReading, checkSeconds }, new Date()),
  );
  if (!result.ok) return result.error;
  revalidatePath("/", "layout");
  return null;
}

export async function rateSummary(id: string, isRight: boolean): Promise<void> {
  const officer = await requireOfficer();
  const db = await getDb();
  if (!(await getApplication(db, String(id)))) return;
  await db.query("insert into ai_feedback (application_id, officer_id, is_right) values ($1, $2, $3)", [
    id, officer.id, isRight === true,
  ]);
}

export async function saveInspection(input: {
  id: string;
  version: number;
  inspection: Omit<Inspection, "photoId">;
  photo: string;
}): Promise<ActionError | null> {
  const officer = await requireOfficer();
  const db = await getDb();
  const app = await getApplication(db, String(input?.id));
  if (!app?.bill) return "not_found";
  const parsed = parseInspection(input, app.bill);
  if (!parsed) return "bad_input";

  const result = await db.transaction((tx) =>
    recordInspection(tx, officer, { id: app.id, version: Number(input.version), ...parsed }, new Date()),
  );
  if (!result.ok) return result.error;
  revalidatePath("/", "layout");
  return null;
}

export async function resetDemoAction(): Promise<void> {
  await requireOfficer();
  await (await getDb()).transaction((tx) => resetDemo(tx, new Date()));
  revalidatePath("/", "layout");
  redirect("/");
}
