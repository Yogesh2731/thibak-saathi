import { problemsInMarathi } from "@/ai/facts";
import { AiError, askGemini } from "@/ai/model";
import { draftReason, type ReasonKind } from "@/ai/write";
import { aiRoute, myApplication } from "@/server/ai-route";

export const maxDuration = 60;

const KINDS: ReasonKind[] = ["return", "reject", "forward"];

export const POST = (request: Request) =>
  aiRoute(async (officer) => {
    const body = (await request.json()) as { id?: unknown; action?: unknown; words?: unknown };
    const { app } = await myApplication(officer, body.id);
    const kind = KINDS.find((k) => k === body.action);
    const words = typeof body.words === "string" ? body.words.trim().slice(0, 1000) : "";
    const problems = problemsInMarathi(app, new Date());
    // With nothing to go on, the AI could only invent a reason.
    if (!kind || (problems.length === 0 && !words)) throw new AiError("failed");
    return { text: await draftReason(kind, problems, words, askGemini) };
  });
