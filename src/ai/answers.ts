/**
 * Finds an answer in this order: the database, the answers saved with the code
 * for the demo cases, then the AI service. Saved answers are always labelled.
 */
import { createHash } from "node:crypto";
import type { Application } from "@/domain/types";
import type { Lang } from "@/i18n";
import type { HistoryEntry } from "@/server/applications";
import type { Db } from "@/server/db";
import { factsFor } from "./facts";
import { askGemini, type AskModel } from "./model";
import { readPapers, type PaperAnswer } from "./read-papers";
import savedWithCode from "./saved-answers.json";
import { summarise, type Summary } from "./write";

interface SavedAnswer {
  model: string;
  at: string;
  output: unknown;
}

export interface AiAnswer<T> {
  output: T;
  saved: boolean;
  /** ISO date and time of the real AI answer. */
  at: string;
}

const keyOf = (...parts: string[]) => createHash("sha256").update(parts.join("\n")).digest("hex").slice(0, 32);

export async function findSaved<T>(db: Db, key: string): Promise<AiAnswer<T> | null> {
  const [row] = await db.query<{ output: T; at: Date }>("select output, at from ai_answers where key = $1", [key]);
  if (row) return { output: row.output, saved: true, at: row.at.toISOString() };
  const shipped = (savedWithCode as Record<string, SavedAnswer>)[key];
  return shipped ? { output: shipped.output as T, saved: true, at: shipped.at } : null;
}

async function answer<T>(
  db: Db, key: string, fresh: boolean, run: () => Promise<{ answer: T; model: string }>,
): Promise<AiAnswer<T>> {
  const found = fresh ? null : await findSaved<T>(db, key);
  if (found) return found;
  const { answer: output, model } = await run();
  const now = new Date();
  await db.query(
    `insert into ai_answers (key, output, model, at) values ($1, $2, $3, $4)
     on conflict (key) do update set output = $2, model = $3, at = $4`,
    [key, JSON.stringify(output), model, now],
  );
  return { output, saved: false, at: now.toISOString() };
}

/** Changes whenever the pictures change, except for the printed date, which is not read. */
export function papersKey({ landRecord: land, quotation: quote }: Application): string {
  return keyOf("papers", JSON.stringify([
    land.farmerName, land.surveyNumber, land.areaHa, Boolean(land.areaSmudged),
    quote.farmerName, quote.surveyNumber, quote.gstNumber,
  ]));
}

export const answerPapers = (db: Db, app: Application, fresh: boolean, readers?: AskModel[]) =>
  answer<PaperAnswer>(db, papersKey(app), fresh, () => readPapers(app, readers));

export function answerSummary(
  db: Db, app: Application, history: HistoryEntry[], lang: Lang, fresh: boolean, ask: AskModel = askGemini,
) {
  const facts = factsFor(app, history, lang, new Date());
  return answer<Summary>(db, keyOf("summary", lang, facts), fresh, () => summarise(facts, lang, ask));
}
