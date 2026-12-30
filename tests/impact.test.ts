import { beforeAll, describe, expect, it } from "vitest";
import { measureImpact, median, type Impact, type ImpactEvent } from "@/domain/impact";
import { listApplications, listImpactEvents } from "@/server/applications";
import { connectLocal, prepare } from "@/server/db";
import { parseCheckSeconds } from "@/server/readings-input";

const now = new Date("2027-01-01T06:00:00Z");
const day = (n: number) => new Date(now.getTime() + n * 86_400_000);
const event = (at: number, action: ImpactEvent["action"], from: ImpactEvent["from"], to: ImpactEvent["to"],
  details: ImpactEvent["details"] = {}, applicationId = "A"): ImpactEvent => ({ applicationId, at: day(at), action, from, to, details });
const step = (impact: Impact, name: string) => impact.steps.find((s) => s.step === name)!;

describe("impact measures", () => {
  it("finds the middle value", () => {
    expect([median([]), median([3]), median([9, 1, 4]), median([1, 2, 3, 10])]).toEqual([null, 3, 4, 2.5]);
  });

  it("does not count the days that the farmer had the application", () => {
    const impact = measureImpact([
      event(0, "submitted", "document_check", "document_check"),
      event(4, "returned_to_farmer", "document_check", "farmer_correction"),
      event(24, "farmer_corrected", "farmer_correction", "document_check"),
      event(25, "papers_checked", "document_check", "document_check"),
      event(27, "recommended", "document_check", "pre_approval"),
      event(39, "pre_approved", "pre_approval", "farmer_installation"),
    ], [], now);
    expect(step(impact, "document_check")).toMatchObject({ decisions: 1, medianDays: 7, onTime: 1 });
    expect(step(impact, "pre_approval")).toMatchObject({ decisions: 1, medianDays: 12, onTime: 0 });
    expect(impact.returns).toEqual({ checked: 1, once: 1, moreThanOnce: 0, byNextOfficer: 0 });
  });

  it("starts a new turn when the next officer sends an application back", () => {
    const impact = measureImpact([
      event(0, "submitted", "document_check", "document_check"),
      event(2, "recommended", "document_check", "pre_approval"),
      event(5, "returned_to_officer", "pre_approval", "document_check"),
      event(9, "returned_to_farmer", "document_check", "farmer_correction"),
      event(10, "farmer_corrected", "farmer_correction", "document_check"),
      event(11, "returned_to_farmer", "document_check", "farmer_correction"),
    ], [], now);
    // The second turn is still open, so only the first one counts.
    expect(step(impact, "document_check")).toMatchObject({ decisions: 1, medianDays: 2 });
    expect(impact.returns).toEqual({ checked: 1, once: 0, moreThanOnce: 1, byNextOfficer: 1 });
  });

  it("keeps AI mistakes made with confidence apart from the ones it doubted", () => {
    const wrong = { field: "land_name", ai: "विठुल", officer: "विठ्ठल" } as const;
    const check = (id: string, details: ImpactEvent["details"]) =>
      event(1, "papers_checked", "document_check", "document_check", details, id);
    const { paperChecks } = measureImpact([
      check("A", { aiReading: [{ ...wrong, sure: true }, { ...wrong, sure: false }], checkSeconds: 60 }),
      check("B", { aiReading: [], checkSeconds: 120 }),
      check("C", { checkSeconds: 240 }),
    ], [], now);
    expect(paperChecks).toEqual({
      withAi: 2, aiFields: 12, corrected: 2, correctedWhenSure: 1, minutesWithAi: 1.5, minutesByHand: 4,
    });
  });

  it("ignores impossible times sent by a browser", () => {
    expect([90.4, 0, -5, 99_999, "60", null].map(parseCheckSeconds)).toEqual([90, undefined, undefined, undefined, undefined, undefined]);
  });
});

describe("impact of the demo applications", () => {
  let impact: Impact;
  beforeAll(async () => {
    const db = await prepare(await connectLocal());
    impact = measureImpact(await listImpactEvents(db), await listApplications(db), new Date());
  }, 60_000);

  it("matches the demo stories", () => {
    expect(impact.approved.count).toBe(1);
    expect(impact.approved.medianDays).toBeCloseTo(27);
    expect(impact.returns).toEqual({ checked: 10, once: 1, moreThanOnce: 0, byNextOfficer: 0 });
    expect(impact.steps.map((s) => [s.decisions, s.overdueNow])).toEqual([[9, 1], [7, 1], [3, 0], [1, 1]]);
  });

  it("does not invent any AI results", () => {
    expect(impact.paperChecks).toMatchObject({ withAi: 0, minutesWithAi: null, minutesByHand: null });
  });
});
