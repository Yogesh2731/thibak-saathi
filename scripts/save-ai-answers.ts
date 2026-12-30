/**
 * Asks Gemini about the demo cases once and keeps its real answers in src/ai/saved-answers.json,
 * so a reviewer sees AI help even when the free service is busy.
 *   npm run save-ai            asks only for what is missing
 */
import { existsSync, writeFileSync } from "node:fs";
import { answerPapers, answerSummary } from "@/ai/answers";
import type { Lang } from "@/i18n";
import { demoFarmerResponds, decideApplication, getApplication, getHistory } from "@/server/applications";
import { connectLocal, prepare } from "@/server/db";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const db = await prepare(await connectLocal());
const load = async (id: string) => (await getApplication(db, id))!;

const jobs: { label: string; run: () => Promise<{ saved: boolean }> }[] = [];
for (const id of ["TS-101", "TS-102", "TS-103", "TS-104"]) {
  const app = await load(id);
  jobs.push({ label: `${id} papers`, run: () => answerPapers(db, app, false) });
}
for (const id of ["TS-105", "TS-106", "TS-110", "TS-111"]) {
  const app = await load(id);
  const history = await getHistory(db, id);
  for (const lang of ["mr", "en"] as Lang[]) {
    jobs.push({ label: `${id} summary ${lang}`, run: () => answerSummary(db, app, history, lang, false) });
  }
}
// The same papers after the farmer has corrected them.
for (const id of ["TS-102", "TS-103"]) {
  const now = new Date();
  const { version } = await load(id);
  await db.transaction((tx) => decideApplication(tx, { id: "sahayyak", role: "assistant" }, { id, version, action: "return", reason: "डेमो दुरुस्ती" }, now));
  await db.transaction((tx) => demoFarmerResponds(tx, { id, version: version + 1 }, now));
  const app = await load(id);
  jobs.push({ label: `${id} corrected papers`, run: () => answerPapers(db, app, false) });
}

// The free tier allows only a few requests a minute, so ask in small groups.
const GROUP = 5;
for (let i = 0; i < jobs.length; i += GROUP) {
  const results = await Promise.all(
    jobs.slice(i, i + GROUP).map(async ({ label, run }) => {
      try {
        const { saved } = await run();
        console.log(saved ? "kept " : "asked", label);
        return !saved;
      } catch (error) {
        console.log("FAILED", label, (error as Error).message);
        return true;
      }
    }),
  );
  const asked = results.filter(Boolean).length;
  if (asked > 0 && i + GROUP < jobs.length) await new Promise((r) => setTimeout(r, 61_000));
}

const rows = await db.query<{ key: string; model: string; at: Date; output: unknown }>("select * from ai_answers order by key");
const { default: earlier } = await import("@/ai/saved-answers.json");
const all = { ...earlier, ...Object.fromEntries(rows.map(({ key, ...rest }) => [key, rest])) };
writeFileSync("src/ai/saved-answers.json", `${JSON.stringify(all, null, 2)}\n`);
console.log(`${Object.keys(all).length} answers saved`);
process.exit(0);
