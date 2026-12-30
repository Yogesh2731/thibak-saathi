/**
 * Plain rule checks. No AI here: the same papers always give the same answer.
 * A rule never decides anything. It tells the officer what to look at.
 */
import { addYears, indiaDate } from "./dates";
import { readNumber, tidy } from "./text";
import type { Application, ItemId, PaperReadings } from "./types";

export type RuleId =
  | "papers"
  | "names"
  | "survey_number"
  | "area"
  | "consent"
  | "repeat_benefit"
  | "dealer"
  | "bill_date"
  | "farm_quantity"
  | "farm_visit";

export interface NameOnPaper {
  paper: "form" | "land_record" | "quotation" | "bill";
  name: string;
}

export interface RuleResult {
  id: RuleId;
  ok: boolean;
  /** Which explanation to show. Wording lives in the language files. */
  message: string;
  values?: Record<string, string | number>;
}

const MAX_HOLDING_HA = 5;
const REPEAT_YEARS = 7;
const SPRINKLER_REPEAT_YEARS = 3;
const GST_FORMAT = /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

export function namesOnPapers(app: Application): NameOnPaper[] {
  const names: NameOnPaper[] = [{ paper: "form", name: app.formName }];
  if (app.readings) {
    names.push({ paper: "land_record", name: app.readings.values.land_name });
    names.push({ paper: "quotation", name: app.readings.values.quote_name });
  }
  if (app.bill) names.push({ paper: "bill", name: app.bill.farmerName });
  return names.filter((n) => n.name !== "");
}

function checkPapers(readings: PaperReadings | null): RuleResult {
  if (!readings) return { id: "papers", ok: false, message: "unread" };
  const ok = readings.unreadable.length === 0;
  return { id: "papers", ok, message: ok ? "read" : "unreadable" };
}

function checkNames(app: Application): RuleResult {
  const ok = new Set(namesOnPapers(app).map((n) => tidy(n.name))).size === 1;
  return { id: "names", ok, message: ok ? "same" : "different" };
}

function checkSurveyNumber(app: Application, readings: PaperReadings): RuleResult {
  const numbers = [app.surveyNumber, readings.values.land_survey, readings.values.quote_survey];
  if (app.bill) numbers.push(app.bill.surveyNumber);
  const ok = new Set(numbers.filter(Boolean).map(tidy)).size === 1;
  return { id: "survey_number", ok, message: ok ? "same" : "different" };
}

function checkArea(app: Application, readings: PaperReadings): RuleResult | null {
  const record = readNumber(readings.values.land_area);
  if (record === null) return null; // an unreadable area is already shown by the papers rule
  const values = { drip: app.dripHa, record, holding: app.holdingHa };
  if (app.holdingHa > MAX_HOLDING_HA) return { id: "area", ok: false, message: "holding_too_big", values };
  if (app.dripHa > record) return { id: "area", ok: false, message: "more_than_record", values };
  return { id: "area", ok: true, message: "within_limit", values };
}

function checkConsent(app: Application): RuleResult {
  if (!app.landRecord.jointHolders) return { id: "consent", ok: true, message: "not_needed" };
  return { id: "consent", ok: app.consentLetter, message: app.consentLetter ? "present" : "missing" };
}

function checkRepeatBenefit(app: Application, today: string): RuleResult {
  const previous = app.previousBenefit;
  if (!previous) return { id: "repeat_benefit", ok: true, message: "none" };
  const values = { date: previous.date };
  if (addYears(previous.date, REPEAT_YEARS) <= today) return { id: "repeat_benefit", ok: true, message: "old", values };
  const sprinklerException =
    previous.kind === "portable_sprinkler" && addYears(previous.date, SPRINKLER_REPEAT_YEARS) <= today;
  return { id: "repeat_benefit", ok: false, message: sprinklerException ? "sprinkler" : "too_soon", values };
}

function checkDealer(app: Application, readings: PaperReadings): RuleResult | null {
  if (readings.unreadable.includes("quote_gst")) return null;
  const numbers = [readings.values.quote_gst];
  if (app.bill) numbers.push(app.bill.gstNumber ?? "");
  if (numbers.some((n) => n === "")) return { id: "dealer", ok: false, message: "gst_missing" };
  const ok = numbers.every((n) => GST_FORMAT.test(tidy(n)));
  return { id: "dealer", ok, message: ok ? "gst_present" : "gst_wrong_format" };
}

function checkBillDate(app: Application): RuleResult | null {
  if (!app.bill || !app.preApprovedAt) return null;
  const ok = app.bill.date >= indiaDate(app.preApprovedAt);
  return { id: "bill_date", ok, message: ok ? "after_approval" : "before_approval" };
}

export interface QuantityRow {
  id: ItemId;
  billed: number;
  counted: number;
}

export function quantityRows(app: Application): QuantityRow[] {
  const { bill, inspection } = app;
  if (!bill || !inspection) return [];
  return bill.items.map((i) => ({ id: i.id, billed: i.quantity, counted: inspection.counted[i.id] }));
}

function checkFarm(app: Application): RuleResult[] {
  if (!app.bill || !app.inspection) return [];
  const { farmerPresent, surveyNumberMatches, systemWorks } = app.inspection;
  const short = quantityRows(app).some((r) => r.counted < r.billed);
  const visitProblem = !surveyNumberMatches
    ? "wrong_land"
    : !systemWorks
      ? "not_working"
      : !farmerPresent
        ? "farmer_absent"
        : null;
  return [
    { id: "farm_quantity", ok: !short, message: short ? "short" : "enough" },
    { id: "farm_visit", ok: visitProblem === null, message: visitProblem ?? "fine" },
  ];
}

export function checkRules(app: Application, now: Date): RuleResult[] {
  const { readings } = app;
  const results = [
    checkPapers(readings),
    readings && checkNames(app),
    readings && checkSurveyNumber(app, readings),
    readings && checkArea(app, readings),
    checkConsent(app),
    checkRepeatBenefit(app, indiaDate(now)),
    readings && checkDealer(app, readings),
    checkBillDate(app),
    ...checkFarm(app),
  ];
  return results.filter((r): r is RuleResult => r !== null);
}
