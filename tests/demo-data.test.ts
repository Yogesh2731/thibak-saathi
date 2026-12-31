import { beforeAll, describe, expect, it } from "vitest";
import { checkRules } from "@/domain/rules";
import { costLimit, estimateSubsidy, paperTotal } from "@/domain/subsidy";
import type { Application } from "@/domain/types";
import {
  decideApplication, demoFarmerResponds, getApplication, getHistory, listApplications, recordInspection, recordReadings,
} from "@/server/applications";
import { connectLocal, prepare } from "@/server/db";
import { readingsFrom } from "@/server/demo-farmer";
import { passwordMatches } from "@/server/password";
import { resetDemo, updateDemoPassword } from "@/server/seed";

type Connection = Awaited<ReturnType<typeof connectLocal>>;
let db: Connection;
const now = new Date();
const load = async (id: string) => (await getApplication(db, id))!;
const warnings = (app: Application) => checkRules(app, now).filter((r) => !r.ok).map((r) => r.id);

beforeAll(async () => {
  db = await prepare(await connectLocal());
}, 60_000);

describe("demo applications", () => {
  it("covers every step", async () => {
    const apps = await listApplications(db);
    expect(apps).toHaveLength(13);
    expect(new Set(apps.map((a) => a.status))).toEqual(
      new Set(["document_check", "pre_approval", "farmer_installation", "field_check", "final_approval", "approved", "rejected"]),
    );
  });

  it.each([
    ["TS-101", []],
    ["TS-102", ["names"]],
    ["TS-103", ["papers", "consent"]],
    ["TS-104", []],
    ["TS-105", ["repeat_benefit"]],
    ["TS-109", ["bill_date"]],
    ["TS-110", ["farm_quantity"]],
  ])("%s raises exactly the expected warnings", async (id, expected) => {
    const app = await load(id);
    // Step 1 papers are still unread, so read them the way a careful officer would.
    expect(warnings({ ...app, readings: app.readings ?? readingsFrom(app) })).toEqual(expected);
  });

  it("asks for the papers to be checked before anything is compared", async () => {
    expect(warnings(await load("TS-102"))).toEqual(["papers"]);
  });

  it("pays only for the pipe found on the farm", async () => {
    const app = await load("TS-110");
    const estimate = estimateSubsidy(app);
    expect(paperTotal(app.bill!) - estimate.cost).toBe(750 * 11);
    expect(estimate.amount).toBe(Math.floor(Math.min(estimate.cost, costLimit(0.6)) * 0.9));
  });
});

describe("saving changes", () => {
  it("takes one application from the first step to final approval", async () => {
    const key = async () => ({ id: "TS-102", version: (await load("TS-102")).version });
    const run = (work: Parameters<Connection["transaction"]>[0]) => db.transaction(work);
    const assistant = { id: "sahayyak", role: "assistant" } as const;
    const deputy = { id: "upkrushi", role: "deputy" } as const;

    let k = await key();
    await run((tx) => decideApplication(tx, assistant, { ...k, action: "return", reason: "नावात फरक आहे" }, now));
    k = await key();
    await run((tx) => demoFarmerResponds(tx, k, now));
    k = await key();
    const readings = readingsFrom(await load("TS-102"));
    await run((tx) => recordReadings(tx, assistant, { ...k, readings }, now));
    expect(warnings(await load("TS-102"))).toEqual([]);
    k = await key();
    await run((tx) => decideApplication(tx, assistant, { ...k, action: "forward", reason: "" }, now));
    k = await key();
    await run((tx) => decideApplication(tx, { id: "taluka", role: "taluka" }, { ...k, action: "forward", reason: "" }, now));
    k = await key();
    await run((tx) => demoFarmerResponds(tx, k, now));
    k = await key();
    const counted = Object.fromEntries((await load("TS-102")).bill!.items.map((i) => [i.id, i.quantity]));
    await run((tx) => recordInspection(tx, deputy, {
      ...k, photo: "data:image/jpeg;base64,AA==",
      inspection: { farmerPresent: true, surveyNumberMatches: true, systemWorks: true, note: "",
        counted: counted as never, location: { lat: 1, lng: 1, demo: true } },
    }, now));
    k = await key();
    await run((tx) => decideApplication(tx, deputy, { ...k, action: "forward", reason: "" }, now));
    k = await key();
    await run((tx) => decideApplication(tx, { id: "upvibhag", role: "subdivision" }, { ...k, action: "forward", reason: "" }, now));

    const done = await load("TS-102");
    expect(done.status).toBe("approved");
    expect(done.approvedAmount).toBe(estimateSubsidy(done).amount);
    expect((await getHistory(db, "TS-102")).map((h) => h.action).reverse()).toEqual([
      "submitted", "returned_to_farmer", "farmer_corrected", "papers_checked", "recommended", "pre_approved", "farmer_billed",
      "inspection_recorded", "subsidy_recommended", "subsidy_approved",
    ]);
  });

  it("refuses a decision made on an old copy of the page", async () => {
    const { version } = await load("TS-101");
    const result = await db.transaction((tx) => decideApplication(tx, { id: "sahayyak", role: "assistant" },
      { id: "TS-101", version: version - 1, action: "forward", reason: "" }, now));
    expect(result).toEqual({ ok: false, error: "changed_by_someone" });
  });

  it("does not let anyone edit or delete history", async () => {
    await expect(db.query("update history set reason = 'x'")).rejects.toThrow(/only be added/);
    await expect(db.query("delete from history")).rejects.toThrow(/only be added/);
  });

  it("uses a new demo password without touching the applications", async () => {
    const hash = async () => (await db.query<{ password_hash: string }>("select password_hash from users where id = 'taluka'"))[0]!.password_hash;
    const before = await listApplications(db);
    await db.transaction((tx) => updateDemoPassword(tx, "a-new-one"));
    const changed = await hash();
    expect([passwordMatches("a-new-one", changed), passwordMatches("thibak-2027", changed)]).toEqual([true, false]);
    await db.transaction((tx) => updateDemoPassword(tx, "a-new-one"));
    expect(await hash()).toBe(changed);
    expect(await listApplications(db)).toEqual(before);
  });

  it("can start the demo again", async () => {
    await db.transaction((tx) => resetDemo(tx, now));
    expect((await load("TS-102")).status).toBe("document_check");
  });
});
