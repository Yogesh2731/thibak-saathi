import { answerSummary } from "@/ai/answers";
import { aiRoute, myApplication } from "@/server/ai-route";
import { getHistory } from "@/server/applications";
import { currentLang } from "@/server/session";

export const maxDuration = 60;

export const POST = (request: Request) =>
  aiRoute(async (officer) => {
    const { id, fresh } = (await request.json()) as { id?: unknown; fresh?: unknown };
    const { db, app } = await myApplication(officer, id);
    return answerSummary(db, app, await getHistory(db, app.id), await currentLang(), fresh === true);
  });
