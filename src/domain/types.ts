/** Shared vocabulary for the whole app. Nothing here depends on the database or the screen. */

export type Role = "assistant" | "taluka" | "deputy" | "subdivision";

export type Status =
  | "document_check"
  | "pre_approval"
  | "field_check"
  | "final_approval"
  | "farmer_correction"
  | "farmer_installation"
  | "approved"
  | "rejected";

export type OfficerStatus = Extract<Status, "document_check" | "pre_approval" | "field_check" | "final_approval">;

export type OfficerAction = "forward" | "return" | "reject";

export type HistoryAction =
  | "submitted"
  | "recommended"
  | "pre_approved"
  | "subsidy_recommended"
  | "subsidy_approved"
  | "returned_to_farmer"
  | "returned_to_officer"
  | "rejected"
  | "inspection_recorded"
  | "papers_checked"
  | "farmer_corrected"
  | "farmer_billed";

export type Category = "general" | "sc" | "st";

/** Text written in both languages, used for made-up names and places. */
export interface Bilingual {
  mr: string;
  en: string;
}

export type ItemId = "lateral" | "pvc_pipe" | "filter" | "fitting";

export interface QuotedItem {
  id: ItemId;
  quantity: number;
  /** Rupees for one unit. */
  rate: number;
}

/** Papers that arrive as pictures and have to be read by a person or by AI. */
export type ScannedPaper = "land_record" | "quotation";

export type ReadingField = "land_name" | "land_survey" | "land_area" | "quote_name" | "quote_survey" | "quote_gst";

/** What the officer confirmed from the pictures. Rules use this, never an unchecked AI answer. */
export interface PaperReadings {
  /** An empty value means that the paper does not show it. */
  values: Record<ReadingField, string>;
  unreadable: ReadingField[];
}

export interface LandRecord {
  farmerName: string;
  village: string;
  surveyNumber: string;
  areaHa: number;
  jointHolders: boolean;
  /** The area is too smudged to read on the picture. */
  areaSmudged?: boolean;
}

export interface DealerPaper {
  farmerName: string;
  surveyNumber: string;
  dealerName: string;
  gstNumber: string | null;
  /** Date printed on the paper, as YYYY-MM-DD. */
  date: string;
  items: QuotedItem[];
}

export interface PreviousBenefit {
  kind: "drip" | "portable_sprinkler";
  /** YYYY-MM-DD */
  date: string;
}

export interface Inspection {
  farmerPresent: boolean;
  surveyNumberMatches: boolean;
  systemWorks: boolean;
  /** What the officer actually counted on the farm. */
  counted: Record<ItemId, number>;
  location: { lat: number; lng: number; demo: boolean };
  /** The image itself is stored separately, so lists stay light. */
  photoId: string;
  note: string;
}

export interface Application {
  id: string;
  farmerName: Bilingual;
  /** Name typed on the application form, compared with every paper. */
  formName: string;
  village: Bilingual;
  surveyNumber: string;
  category: Category;
  /** All land the farmer holds. Decides the subsidy percentage. */
  holdingHa: number;
  /** Area on which drip will be fitted. */
  dripHa: number;
  status: Status;
  /** Which officer step a farmer's correction goes back to. */
  returnTo: OfficerStatus | null;
  dueAt: Date | null;
  /** Time left on the officer's clock while the farmer is correcting papers. */
  pausedMs: number | null;
  corrected: boolean;
  preApprovedAt: Date | null;
  approvedAmount: number | null;
  /** What is really printed on the pictures. Used to draw them, not to judge the application. */
  landRecord: LandRecord;
  quotation: DealerPaper;
  /** Null until an officer has checked the pictures. */
  readings: PaperReadings | null;
  consentLetter: boolean;
  previousBenefit: PreviousBenefit | null;
  bill: DealerPaper | null;
  inspection: Inspection | null;
  /** Goes up by one on every change, so two people cannot overwrite each other. */
  version: number;
}
