/**
 * Made-up applications. Each one is played through the real workflow with past
 * dates, so its status, deadline and history always agree with each other.
 */
import { indiaDate } from "@/domain/dates";
import type { Application, Category, DealerPaper, OfficerAction, PreviousBenefit, QuotedItem } from "@/domain/types";
import { OFFICER_DAYS } from "@/domain/workflow";
import {
  decideApplication, demoFarmerResponds, recordInspection, recordReadings, submitApplication, type ChangeResult,
} from "./applications";
import type { Db } from "./db";
import { DEMO_GST, readingsFrom, yearsAgo } from "./demo-farmer";
import { DEMO_PASSWORD, DEMO_USERS } from "./demo-users";
import { hashPassword, passwordMatches } from "./password";

const DAY_MS = 24 * 60 * 60 * 1000;

const DEMO_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><rect width="400" height="260" fill="#cfe3ea"/><rect y="110" width="400" height="150" fill="#8a6844"/><g stroke="#1d2b28" stroke-width="4"><path d="M0 140H400M0 180H400M0 225H400"/></g><g fill="#3f7d3a"><circle cx="60" cy="132" r="13"/><circle cx="160" cy="132" r="13"/><circle cx="260" cy="132" r="13"/><circle cx="350" cy="132" r="13"/><circle cx="100" cy="172" r="16"/><circle cx="220" cy="172" r="16"/><circle cx="330" cy="172" r="16"/><circle cx="60" cy="215" r="19"/><circle cx="190" cy="215" r="19"/><circle cx="310" cy="215" r="19"/></g><text x="200" y="60" font-size="26" text-anchor="middle" fill="#1d2b28">DEMO</text></svg>`,
)}`;

/** Amounts of pipe follow the guideline's sample list, about 8,250 m of lateral per hectare. */
function itemsFor(areaHa: number): QuotedItem[] {
  return [
    { id: "lateral", quantity: Math.round((8250 * areaHa) / 50) * 50, rate: 11 },
    { id: "pvc_pipe", quantity: 78, rate: 90 },
    { id: "filter", quantity: 1, rate: 5500 },
    { id: "fitting", quantity: 1, rate: 6000 },
  ];
}

type Move =
  | { daysAgo: number; by: "farmer" }
  | { daysAgo: number; by: "inspection"; lateral?: number; note?: string }
  | { daysAgo: number; by: "officer"; action: OfficerAction; reason?: string };

interface Story {
  id: string;
  name: [mr: string, en: string];
  village: [mr: string, en: string];
  survey: string;
  category?: Category;
  holdingHa: number;
  dripHa: number;
  jointHolders?: boolean;
  areaSmudged?: boolean;
  previousBenefit?: PreviousBenefit;
  quotation?: Partial<DealerPaper>;
  billDaysAgo?: number;
  submittedDaysAgo: number;
  moves?: Move[];
}

const officer = (daysAgo: number, action: OfficerAction = "forward", reason?: string): Move => ({
  daysAgo, by: "officer", action, reason,
});
const farmer = (daysAgo: number): Move => ({ daysAgo, by: "farmer" });

const NAMUNEWADI: [string, string] = ["नमुनेवाडी", "Namunewadi"];
const KALPITGAON: [string, string] = ["कल्पितगाव", "Kalpitgaon"];
const DEMOPUR: [string, string] = ["डेमोपूर", "Demopur"];

const stories = (now: Date): Story[] => [
  // Step 1: document check
  { id: "TS-101", name: ["सुनीता गणपत जाधव", "Sunita Ganpat Jadhav"], village: KALPITGAON, survey: "८७/१",
    holdingHa: 1.2, dripHa: 1, submittedDaysAgo: 3 },
  { id: "TS-102", name: ["रमेश विठ्ठल पाटील", "Ramesh Vitthal Patil"], village: NAMUNEWADI, survey: "१४२/२",
    holdingHa: 0.8, dripHa: 0.8, quotation: { farmerName: "रमेश विठल पाटिल" }, submittedDaysAgo: 10 },
  { id: "TS-103", name: ["कमल बाळू गायकवाड", "Kamal Balu Gaikwad"], village: DEMOPUR, survey: "२३/४",
    holdingHa: 1.6, dripHa: 0.6, jointHolders: true, areaSmudged: true, submittedDaysAgo: 12 },
  { id: "TS-104", name: ["दत्तात्रय रामू साळुंखे", "Dattatray Ramu Salunkhe"], village: KALPITGAON, survey: "५६/३",
    holdingHa: 2.4, dripHa: 1, quotation: { gstNumber: null }, submittedDaysAgo: 9,
    moves: [officer(6, "return", "दरपत्रकावर विक्रेत्याचा जीएसटी क्रमांक नाही. क्रमांक असलेले दरपत्रक जोडा."), farmer(1)] },
  // Step 2: pre-approval
  { id: "TS-105", name: ["प्रकाश नामदेव चव्हाण", "Prakash Namdev Chavan"], village: NAMUNEWADI, survey: "९८/१",
    holdingHa: 1.5, dripHa: 1, previousBenefit: { kind: "drip", date: yearsAgo(now, 4) }, submittedDaysAgo: 14,
    moves: [officer(8, "forward", "याच जमिनीवर ४ वर्षांपूर्वी लाभ घेतल्याची नोंद आहे. निर्णयासाठी पुढे पाठवत आहे.")] },
  { id: "TS-106", name: ["लता मारुती कांबळे", "Lata Maruti Kamble"], village: DEMOPUR, survey: "११/२", category: "sc",
    holdingHa: 0.9, dripHa: 0.8, submittedDaysAgo: 17, moves: [officer(11)] },
  // With the farmer: buying and fitting
  { id: "TS-107", name: ["गणेश महादू भोसले", "Ganesh Mahadu Bhosale"], village: KALPITGAON, survey: "७४/५",
    holdingHa: 3.1, dripHa: 1.4, submittedDaysAgo: 28, moves: [officer(22), officer(12)] },
  // Step 3: farm check
  { id: "TS-108", name: ["शोभा अशोक निकम", "Shobha Ashok Nikam"], village: NAMUNEWADI, survey: "१३०/१",
    holdingHa: 1, dripHa: 0.8, submittedDaysAgo: 45, moves: [officer(38), officer(31), farmer(8)] },
  { id: "TS-109", name: ["संजय तुकाराम पवार", "Sanjay Tukaram Pawar"], village: DEMOPUR, survey: "४१/२",
    holdingHa: 2, dripHa: 1.2, billDaysAgo: 30, submittedDaysAgo: 40, moves: [officer(33), officer(25), farmer(5)] },
  // Step 4: final approval
  { id: "TS-110", name: ["विमल शंकर राठोड", "Vimal Shankar Rathod"], village: KALPITGAON, survey: "६२/१", category: "st",
    holdingHa: 0.7, dripHa: 0.6, submittedDaysAgo: 50,
    moves: [officer(43), officer(36), farmer(15), { daysAgo: 7, by: "inspection", lateral: 4200, note: "लॅटरल ७५० मीटर कमी आढळली. बाकी संच चालू आहे." },
      officer(7, "forward", "प्रत्यक्ष आढळलेल्या लांबीनुसार अनुदान काढावे.")] },
  { id: "TS-111", name: ["अरुण सखाराम जगताप", "Arun Sakharam Jagtap"], village: NAMUNEWADI, survey: "१५५/३",
    holdingHa: 1.8, dripHa: 1, submittedDaysAgo: 58,
    moves: [officer(50), officer(42), farmer(20), { daysAgo: 11, by: "inspection" }, officer(11)] },
  // Finished
  { id: "TS-112", name: ["मंगल दिनकर थोरात", "Mangal Dinkar Thorat"], village: DEMOPUR, survey: "१९/१",
    holdingHa: 1.1, dripHa: 0.8, submittedDaysAgo: 70,
    moves: [officer(64), officer(57), farmer(35), { daysAgo: 28, by: "inspection" }, officer(28), officer(21)] },
  { id: "TS-113", name: ["बाळासाहेब केरू माने", "Balasaheb Keru Mane"], village: KALPITGAON, survey: "३६/२",
    holdingHa: 2.2, dripHa: 1, previousBenefit: { kind: "drip", date: yearsAgo(now, 2) }, submittedDaysAgo: 30,
    moves: [officer(24, "forward", "मागील लाभाची नोंद आढळली. तपासून निर्णय घ्यावा."),
      officer(18, "reject", "याच जमिनीवर २ वर्षांपूर्वी ठिबक अनुदान घेतले आहे. नियमानुसार ७ वर्षे पूर्ण झालेली नाहीत.")] },
];

function newApplication(story: Story, submittedAt: Date): Application {
  const [mr, en] = story.name;
  const quotation: DealerPaper = {
    farmerName: mr,
    surveyNumber: story.survey,
    dealerName: "नमुना ठिबक विक्री केंद्र",
    gstNumber: DEMO_GST,
    date: indiaDate(new Date(submittedAt.getTime() - 2 * DAY_MS)),
    items: itemsFor(story.dripHa),
    ...story.quotation,
  };
  return {
    id: story.id,
    farmerName: { mr, en },
    formName: mr,
    village: { mr: story.village[0], en: story.village[1] },
    surveyNumber: story.survey,
    category: story.category ?? "general",
    holdingHa: story.holdingHa,
    dripHa: story.dripHa,
    status: "document_check",
    returnTo: null,
    dueAt: new Date(submittedAt.getTime() + OFFICER_DAYS * DAY_MS),
    pausedMs: null,
    corrected: false,
    preApprovedAt: null,
    approvedAmount: null,
    landRecord: {
      farmerName: mr,
      village: story.village[0],
      surveyNumber: story.survey,
      areaHa: Math.max(story.dripHa, Math.min(story.holdingHa, story.dripHa + 0.2)),
      jointHolders: story.jointHolders ?? false,
      areaSmudged: story.areaSmudged ?? false,
    },
    quotation,
    readings: null,
    consentLetter: false,
    previousBenefit: story.previousBenefit ?? null,
    bill: null,
    inspection: null,
    version: 0,
  };
}

const ROLE_FOR_STATUS = {
  document_check: "assistant",
  pre_approval: "taluka",
  field_check: "deputy",
  final_approval: "subdivision",
} as const;

async function play(tx: Db, story: Story, now: Date): Promise<void> {
  const at = (daysAgo: number) => new Date(now.getTime() - daysAgo * DAY_MS);
  let app = newApplication(story, at(story.submittedDaysAgo));
  await submitApplication(tx, app, at(story.submittedDaysAgo));
  app = { ...app, version: 1 };

  for (const move of story.moves ?? []) {
    const when = at(move.daysAgo);
    let result: ChangeResult;
    if (move.by === "officer" && app.status === "document_check") {
      const assistant = { id: DEMO_USERS.find((u) => u.role === "assistant")!.id, role: "assistant" } as const;
      result = await recordReadings(tx, assistant, { id: app.id, version: app.version, readings: readingsFrom(app) }, when);
      if (result.ok) app = result.app;
    }
    const key = { id: app.id, version: app.version };
    if (move.by === "farmer") {
      result = await demoFarmerResponds(tx, key, when);
    } else {
      const role = ROLE_FOR_STATUS[app.status as keyof typeof ROLE_FOR_STATUS];
      const actor = { id: DEMO_USERS.find((u) => u.role === role)!.id, role };
      if (move.by === "officer") {
        result = await decideApplication(tx, actor, { ...key, action: move.action, reason: move.reason ?? "" }, when);
      } else {
        const billed = Object.fromEntries(app.bill!.items.map((i) => [i.id, i.quantity]));
        result = await recordInspection(tx, actor, {
          ...key,
          photo: DEMO_PHOTO,
          inspection: {
            farmerPresent: true,
            surveyNumberMatches: true,
            systemWorks: true,
            counted: { lateral: 0, pvc_pipe: 0, filter: 0, fitting: 0, ...billed, ...(move.lateral && { lateral: move.lateral }) },
            location: { lat: 19.5, lng: 75.5, demo: true },
            note: move.note ?? "",
          },
        }, when);
      }
    }
    if (!result.ok) throw new Error(`Demo story ${story.id} broke at ${move.daysAgo} days ago: ${result.error}`);
    app = result.app;
  }

  // One made-up bill is dated before pre-approval, which the rules must catch.
  if (story.billDaysAgo !== undefined && app.bill) {
    await tx.query("update applications set papers = jsonb_set(papers, '{bill,date}', $2::jsonb) where id = $1", [
      app.id, JSON.stringify(indiaDate(at(story.billDaysAgo))),
    ]);
  }
}

export async function seedDemo(tx: Db, now: Date): Promise<void> {
  const passwordHash = hashPassword(DEMO_PASSWORD);
  for (const u of DEMO_USERS) {
    await tx.query("insert into users (id, role, name_mr, name_en, password_hash) values ($1, $2, $3, $4, $5)", [
      u.id, u.role, u.nameMr, u.nameEn, passwordHash,
    ]);
  }
  for (const story of stories(now)) await play(tx, story, now);
}

/** Passwords are stored in the database, so a new DEMO_PASSWORD has to be copied there too. */
export async function updateDemoPassword(tx: Db, password: string): Promise<void> {
  const users = await tx.query<{ password_hash: string }>("select password_hash from users");
  if (users.every((u) => passwordMatches(password, u.password_hash))) return;
  await tx.query("update users set password_hash = $1", [hashPassword(password)]);
}

/** Clears everything and starts the demo again with fresh dates. */
export async function resetDemo(tx: Db, now: Date): Promise<void> {
  await tx.query("truncate history, photos, ai_feedback, applications, users restart identity");
  await seedDemo(tx, now);
}
