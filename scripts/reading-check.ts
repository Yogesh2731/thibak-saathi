/** Measures how well each model copies names from the demo papers. Uses 4 requests per model. */
import { existsSync } from "node:fs";
import { askOne, READERS } from "@/ai/model";
import { readPapers } from "@/ai/read-papers";
import { getApplication } from "@/server/applications";
import { connectLocal, prepare } from "@/server/db";
import { farmerCorrection } from "@/server/demo-farmer";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const db = await prepare(await connectLocal());
const original = (await getApplication(db, "TS-102"))!;
const corrected = farmerCorrection({ ...original, returnTo: "document_check" }, new Date()).app;

const lines = await Promise.all(
  READERS.flatMap((model) =>
    [original, original, corrected, corrected].map(async (app) => {
      const started = Date.now();
      try {
        const { answer: a } = await readPapers(app, [askOne(model)]);
        const verdict = (got: string, printed: string) => (got === printed ? "right" : `WRONG ${got} (printed ${printed})`);
        return `${model} ${((Date.now() - started) / 1000).toFixed(1)}s land ${verdict(a.land_name.value, app.landRecord.farmerName)}, quotation ${verdict(a.quote_name.value, app.quotation.farmerName)}`;
      } catch (error) {
        return `${model} ${(error as Error).message}`;
      }
    }),
  ),
);
console.log(lines.join("\n"));
process.exit(0);
