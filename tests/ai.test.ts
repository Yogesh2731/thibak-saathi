import { beforeAll, describe, expect, it } from "vitest";
import { answerPapers, answerSummary } from "@/ai/answers";
import { inventedNumbers } from "@/ai/guard";
import { AiError, type AskModel } from "@/ai/model";
import { readPapers } from "@/ai/read-papers";
import { draftReason, summarise } from "@/ai/write";
import { getApplication, getHistory } from "@/server/applications";
import { connectLocal, prepare } from "@/server/db";
import { parseReadings } from "@/server/readings-input";

/** Stands in for Gemini, and still checks the answer against the real schema. */
const fake = (answer: unknown, seen: string[] = []): AskModel => async (parts, schema) => {
  for (const p of parts) seen.push(p.type === "text" ? p.text : p.type);
  return { answer: schema.parse(answer), model: "fake" };
};
const code = (work: Promise<unknown>) => work.then(() => null, (e: unknown) => (e instanceof AiError ? e.code : "other"));

let db: Awaited<ReturnType<typeof connectLocal>>;
const load = async (id: string) => (await getApplication(db, id))!;
beforeAll(async () => { db = await prepare(await connectLocal()); }, 60_000);

const plain = { value: "१४२/२", status: "clear" };
const papers = (quoteName: object) => ({
  land_name: { letters: ["र", "मे", "श"], value: "रमेश", status: "clear" },
  land_survey: plain, land_area: { value: "०.८०", status: "clear" },
  quote_name: quoteName, quote_survey: plain, quote_gst: { value: "", status: "clear" },
});

describe("reading papers", () => {
  it("sends both pictures and doubts a name whose letters disagree with its spelling", async () => {
    const seen: string[] = [];
    const answer = papers({ letters: ["वि", "ठ", "ल"], value: "विठ्ठल", status: "clear" });
    const { answer: read } = await readPapers(await load("TS-102"), [fake(answer, seen), fake(answer)]);
    expect(seen.slice(1)).toEqual(["image", "image"]);
    expect(read.quote_name).toEqual({ value: "विठ्ठल", status: "unsure" });
    expect(read.land_name.status).toBe("clear");
    expect(read.quote_gst.status).toBe("missing");
  });

  it("drops a value that the AI itself calls unreadable", async () => {
    const answer = papers({ letters: [], value: "रमेश", status: "unreadable" });
    const { answer: read } = await readPapers(await load("TS-102"), [fake(answer), fake(answer)]);
    expect(read.quote_name).toEqual({ value: "", status: "unreadable" });
  });

  it("doubts a name when the two readers disagree, or when only one answered", async () => {
    const app = await load("TS-102");
    const one = papers({ letters: ["वि", "ठु", "ल"], value: "विठुल", status: "clear" });
    const two = papers({ letters: ["वि", "ठ", "ल"], value: "विठल", status: "clear" });
    const both = await readPapers(app, [fake(one), fake(two)]);
    expect(both.answer.quote_name).toEqual({ value: "विठुल", status: "unsure" });
    expect(both.answer.land_name.status).toBe("clear");
    const busy: AskModel = async () => { throw new AiError("busy"); };
    const alone = await readPapers(app, [busy, fake(two)]);
    expect(alone.answer.land_name.status).toBe("unsure");
    expect(alone.answer.land_survey.status).toBe("clear");
    expect(await code(readPapers(app, [busy, busy]))).toBe("busy");
  });

  it("reuses an answer until the officer asks again", async () => {
    const app = { ...(await load("TS-102")), formName: "x" };
    app.quotation = { ...app.quotation, farmerName: "फक्त चाचणी" };
    const answer = papers({ letters: ["र"], value: "र", status: "clear" });
    expect((await answerPapers(db, app, false, [fake(answer)])).saved).toBe(false);
    expect((await answerPapers(db, app, false, [async () => { throw new Error("must not ask"); }])).saved).toBe(true);
    expect((await answerPapers(db, app, true, [fake(answer)])).saved).toBe(false);
  });
});

describe("texts written by AI", () => {
  it("finds invented numbers in Marathi or English digits", () => {
    expect(inventedNumbers("₹६६,७३६ आणि ७ वर्षे", '{"amount":66736,"years":7}')).toEqual([]);
    expect(inventedNumbers("₹७०,००० मिळतील", '{"amount":66736}')).toEqual(["70000"]);
  });

  it("refuses a summary or note with an invented number", async () => {
    expect(await code(summarise('{"area":0.8}', "mr", fake({ summary: "क्षेत्र ९ हेक्टर आहे.", attention: [] })))).toBe("unsafe");
    expect(await code(draftReason("return", ["नाव वेगळे आहे"], "", fake({ note: "१५ दिवसांत कागद द्या." })))).toBe("unsafe");
    expect(await draftReason("return", [], "५ कागद द्या", fake({ note: " ५ कागद द्या. " }))).toBe("५ कागद द्या.");
  });

  it("gives the same facts every time, so saved answers can be found again", async () => {
    const app = await load("TS-105");
    const seen: string[] = [];
    await answerSummary(db, app, await getHistory(db, app.id), "mr", true, fake({ summary: "ठीक", attention: [] }, seen));
    expect(seen[0]).toContain('"yearsAgo": 4');
    expect(seen[0]).not.toMatch(/२०२\d/);
  });
});

describe("what the officer sends back", () => {
  const values = { land_name: "अ", land_survey: "१/२", land_area: "०.८", quote_name: "अ", quote_survey: "१/२", quote_gst: "" };
  it("allows an empty GST number, but no other empty field unless marked unreadable", () => {
    expect(parseReadings({ values, unreadable: [] })).not.toBeNull();
    expect(parseReadings({ values: { ...values, land_area: "" }, unreadable: [] })).toBeNull();
    expect(parseReadings({ values: { ...values, land_area: "" }, unreadable: ["land_area"] })).not.toBeNull();
    expect(parseReadings({ values: { ...values, land_area: "खूप" }, unreadable: [] })).toBeNull();
  });
});
