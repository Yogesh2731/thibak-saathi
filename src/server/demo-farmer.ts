import { addYears, indiaDate } from "@/domain/dates";
import type { Application, DealerPaper, PaperReadings } from "@/domain/types";

export const DEMO_GST = "27DEMOA0001A1Z5";

export interface PaperChange {
  paper: "form" | "land_record" | "quotation" | "bill" | "consent" | "installation";
  field: "name" | "survey_number" | "gst" | "letter" | "items" | "date" | "clear_copy";
  from: string;
  to: string;
}

/** What a careful officer would note down from the pictures. */
export function readingsFrom(app: Application): PaperReadings {
  const { landRecord: land, quotation: quote } = app;
  return {
    values: {
      land_name: land.farmerName,
      land_survey: land.surveyNumber,
      land_area: land.areaSmudged ? "" : String(land.areaHa),
      quote_name: quote.farmerName,
      quote_survey: quote.surveyNumber,
      quote_gst: quote.gstNumber ?? "",
    },
    unreadable: land.areaSmudged ? ["land_area"] : [],
  };
}

/**
 * What a helpful farmer would send back: papers that agree with the land record.
 * Things a farmer cannot change, such as an earlier subsidy, stay as they are.
 */
export function farmerCorrection(app: Application, now: Date): { app: Application; changes: PaperChange[] } {
  const changes: PaperChange[] = [];
  const { farmerName, surveyNumber } = app.landRecord;

  const correctPaper = (kind: "quotation" | "bill", paper: DealerPaper): DealerPaper => {
    if (paper.farmerName !== farmerName) {
      changes.push({ paper: kind, field: "name", from: paper.farmerName, to: farmerName });
    }
    if (paper.surveyNumber !== surveyNumber) {
      changes.push({ paper: kind, field: "survey_number", from: paper.surveyNumber, to: surveyNumber });
    }
    if (!paper.gstNumber) changes.push({ paper: kind, field: "gst", from: "", to: DEMO_GST });
    return { ...paper, farmerName, surveyNumber, gstNumber: paper.gstNumber ?? DEMO_GST };
  };

  if (app.formName !== farmerName) changes.push({ paper: "form", field: "name", from: app.formName, to: farmerName });
  if (app.surveyNumber !== surveyNumber) {
    changes.push({ paper: "form", field: "survey_number", from: app.surveyNumber, to: surveyNumber });
  }
  if (app.landRecord.areaSmudged) changes.push({ paper: "land_record", field: "clear_copy", from: "", to: "" });
  const consentNeeded = app.landRecord.jointHolders && !app.consentLetter;
  if (consentNeeded) changes.push({ paper: "consent", field: "letter", from: "", to: indiaDate(now) });
  // Back from the farm check: the missing parts are now fitted, so the officer must count again.
  if (app.returnTo === "field_check") {
    changes.push({ paper: "installation", field: "items", from: "", to: indiaDate(now) });
  }

  const corrected: Application = {
    ...app,
    formName: farmerName,
    surveyNumber,
    consentLetter: app.consentLetter || consentNeeded,
    landRecord: { ...app.landRecord, areaSmudged: false },
    quotation: correctPaper("quotation", app.quotation),
    bill: app.bill && correctPaper("bill", app.bill),
    inspection: null,
  };
  // New papers at step 1 must be read again. After that step, nobody re-reads them.
  corrected.readings = app.returnTo === "document_check" ? null : readingsFrom(corrected);
  return { changes, app: corrected };
}

/** The farmer buys the quoted system and uploads the bill. */
export function farmerBill(app: Application, now: Date): Application {
  return { ...app, bill: { ...app.quotation, date: indiaDate(now) } };
}

export const yearsAgo = (now: Date, years: number) => addYears(indiaDate(now), -years);
