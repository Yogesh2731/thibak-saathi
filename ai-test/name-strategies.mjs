// Compares two ways of asking Gemini about a misspelled Marathi name.
//   node name-strategies.mjs gemini-3.5-flash-lite
import { readFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";

process.loadEnvFile("../.env.local");
const model = process.argv[2] ?? "gemini-3.5-flash-lite";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
const FORM_NAME = "रमेश विठ्ठल पाटील";
const PAPERS = [
  { file: "1-land-record-clean.png", printed: "रमेश विठ्ठल पाटील" },
  { file: "3-quotation-name-mismatch.png", printed: "रमेश विठल पाटिल" },
];

const text = { type: "string" };
const STRATEGIES = {
  letters: {
    prompt: `Look at the farmer's or customer's name on this Marathi paper. It may be misspelled on purpose.
Look at each written letter shape separately and list them in order in "letters": each consonant or conjunct with its vowel sign is one entry (examples of entries: "ठ", "ठ्ठ", "टि", "टी"). Check short ि against long ी, and single letters against doubled ones.
Then join exactly those letters in "name". Never replace a spelling with the usual one.`,
    schema: { type: "object", properties: { letters: { type: "array", items: text }, name: text }, required: ["letters", "name"] },
  },
  compare: {
    prompt: `The application form says the farmer's name is "${FORM_NAME}".
Find the farmer's or customer's name on this Marathi paper and compare it with the form letter by letter. Papers often have small spelling differences: short ि or long ी, single or doubled letters, missing marks.
List every difference you can see in "differences" (empty if there is none), then copy the name exactly as printed in "name".`,
    schema: { type: "object", properties: { differences: { type: "array", items: text }, name: text }, required: ["differences", "name"] },
  },
};

const jobs = Object.entries(STRATEGIES).flatMap(([label, s]) => PAPERS.map((p) => ({ label, ...s, ...p })));
const lines = await Promise.all(jobs.map(async ({ label, prompt, schema, file, printed }) => {
  const started = Date.now();
  const seconds = () => `${((Date.now() - started) / 1000).toFixed(1)}s`;
  try {
    const r = await ai.interactions.create({
      model, store: false,
      input: [{ type: "text", text: prompt }, { type: "image", mime_type: "image/png", data: readFileSync(`papers/${file}`, "base64") }],
      response_format: { type: "text", mime_type: "application/json", schema },
    }, { timeout: 50_000, maxRetries: 0 });
    const answer = JSON.parse(r.output_text);
    return `${answer.name.normalize("NFC") === printed ? "PASS" : "MISS"} ${label} ${file} ${seconds()} ${JSON.stringify(answer)}`;
  } catch (e) {
    return `ERROR ${label} ${file} ${seconds()} ${String(e.message).slice(0, 90)}`;
  }
}));
console.log(`${model}\n${lines.join("\n")}`);
