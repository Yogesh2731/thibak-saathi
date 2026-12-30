import { describe, expect, it } from "vitest";
import { daysUntil } from "@/domain/dates";
import { byPriority, urgency } from "@/domain/priority";
import { costLimit, subsidyPercent } from "@/domain/subsidy";
import type { OfficerAction, Role, Status } from "@/domain/types";
import { decide, farmerResponds, type WorkflowError } from "@/domain/workflow";

const now = new Date("2027-01-01T06:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);

const at = (status: Status) => ({ status, returnTo: null, dueAt: days(4), pausedMs: null });
const act = (status: Status, role: Role, action: OfficerAction, extra = {}) =>
  decide(at(status), { role, action, reason: "", openWarnings: 0, inspectionDone: true, papersChecked: true, now, ...extra });
const errorOf = (r: ReturnType<typeof act>): WorkflowError | null => (r.ok ? null : r.error);

describe("workflow", () => {
  it.each([
    ["document_check", "assistant", "pre_approval"],
    ["pre_approval", "taluka", "farmer_installation"],
    ["field_check", "deputy", "final_approval"],
    ["final_approval", "subdivision", "approved"],
  ] as const)("%s moves forward to the right place", (status, role, to) => {
    const r = act(status, role, "forward");
    expect(r.ok && r.value.next.status).toBe(to);
  });

  it("stops an officer from acting on someone else's step", () => {
    expect(errorOf(act("pre_approval", "assistant", "forward"))).toBe("not_your_step");
    expect(errorOf(act("approved", "subdivision", "forward"))).toBe("not_your_step");
  });

  it("allows rejection only at steps 2 and 3", () => {
    const reason = { reason: "पुरेसे कारण" };
    expect(errorOf(act("document_check", "assistant", "reject", reason))).toBe("action_not_allowed");
    expect(errorOf(act("final_approval", "subdivision", "reject", reason))).toBe("action_not_allowed");
    expect(act("pre_approval", "taluka", "reject", reason).ok).toBe(true);
    expect(act("field_check", "deputy", "reject", reason).ok).toBe(true);
  });

  it("needs a reason to return, reject, or go ahead with an open warning", () => {
    expect(errorOf(act("document_check", "assistant", "return", { reason: "   " }))).toBe("reason_required");
    expect(errorOf(act("pre_approval", "taluka", "reject"))).toBe("reason_required");
    expect(errorOf(act("document_check", "assistant", "forward", { openWarnings: 1 }))).toBe("warning_note_required");
  });

  it("needs the papers to be checked before recommending", () => {
    expect(errorOf(act("document_check", "assistant", "forward", { papersChecked: false }))).toBe("papers_required");
  });

  it("needs a farm check before recommending subsidy", () => {
    expect(errorOf(act("field_check", "deputy", "forward", { inspectionDone: false }))).toBe("inspection_required");
  });

  it("pauses the officer's clock while the farmer corrects papers", () => {
    const returned = act("document_check", "assistant", "return", { reason: "जीएसटी क्रमांक नाही" });
    if (!returned.ok) throw new Error(returned.error);
    expect(returned.value.next).toMatchObject({ status: "farmer_correction", returnTo: "document_check", dueAt: null });
    const back = farmerResponds(returned.value.next, days(20));
    if (!back.ok) throw new Error(back.error);
    expect(back.value.next).toMatchObject({ status: "document_check", corrected: true, dueAt: days(24) });
  });

  it("refuses a farmer response when nothing is waiting for the farmer", () => {
    expect(farmerResponds(at("pre_approval"), now).ok).toBe(false);
  });
});

describe("deadlines and priority", () => {
  it("counts days by the Indian calendar", () => {
    // 23:00 and 00:30 in India are different days, though only 90 minutes apart.
    expect(daysUntil(new Date("2027-01-01T19:00:00Z"), new Date("2027-01-01T17:30:00Z"))).toBe(1);
  });

  it("puts overdue first, then the nearest, and corrected ahead on the same day", () => {
    const queue = [
      { id: "later", dueAt: days(6), corrected: true },
      { id: "today", dueAt: days(0), corrected: false },
      { id: "today-corrected", dueAt: days(0), corrected: true },
      { id: "overdue", dueAt: days(-2), corrected: false },
    ];
    expect(queue.sort(byPriority(now)).map((a) => a.id)).toEqual(["overdue", "today-corrected", "today", "later"]);
    expect([-1, 0, 3, 4].map((n) => urgency(days(n), now))).toEqual(["overdue", "today", "soon", "normal"]);
  });
});

describe("subsidy", () => {
  it("uses the guideline's percentages", () => {
    expect(subsidyPercent("general", 2)).toBe(80);
    expect(subsidyPercent("general", 2.01)).toBe(75);
    expect(subsidyPercent("sc", 4)).toBe(90);
  });

  it("uses the guideline's cost limits, and a straight line between them", () => {
    expect(costLimit(1)).toBe(127501);
    expect(costLimit(5)).toBe(619326);
    expect(costLimit(1.5)).toBe(184961);
  });
});
