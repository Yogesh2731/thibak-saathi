import "server-only";
import { AiError } from "@/ai/model";
import { STEPS, isOfficerStatus } from "@/domain/workflow";
import { getApplication } from "./applications";
import { getDb } from "./db";
import { currentOfficer, type SignedInOfficer } from "./session";

/** Common start and end of every AI address: sign-in check, and plain error codes. */
export async function aiRoute(work: (officer: SignedInOfficer) => Promise<unknown>): Promise<Response> {
  const officer = await currentOfficer();
  if (!officer) return Response.json({ error: "failed" }, { status: 401 });
  try {
    return Response.json(await work(officer));
  } catch (error) {
    if (!(error instanceof AiError)) console.error(error);
    return Response.json({ error: error instanceof AiError ? error.code : "failed" }, { status: 502 });
  }
}

/** AI may be used only by the officer who has the application now. */
export async function myApplication(officer: SignedInOfficer, id: unknown) {
  const db = await getDb();
  const app = typeof id === "string" ? await getApplication(db, id) : null;
  if (!app || !isOfficerStatus(app.status) || STEPS[app.status].role !== officer.role) throw new AiError("failed");
  return { db, app };
}
