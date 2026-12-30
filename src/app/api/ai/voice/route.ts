import { AiError, askGemini } from "@/ai/model";
import { writeDownVoice } from "@/ai/write";
import { aiRoute } from "@/server/ai-route";

export const maxDuration = 60;

const MAX_BYTES = 3_000_000;
/** What phone browsers record, and the name Gemini uses for each. */
const TYPES: Record<string, string> = { "audio/webm": "audio/webm", "audio/ogg": "audio/ogg", "audio/mp4": "audio/m4a", "audio/wav": "audio/wav" };

export const POST = (request: Request) =>
  aiRoute(async (officer) => {
    const type = TYPES[request.headers.get("content-type")?.split(";")[0] ?? ""];
    if (officer.role !== "deputy" || !type || Number(request.headers.get("content-length")) > MAX_BYTES) throw new AiError("failed");
    const audio = Buffer.from(await request.arrayBuffer());
    if (audio.length === 0 || audio.length > MAX_BYTES) throw new AiError("failed");
    return { text: await writeDownVoice({ type, base64: audio.toString("base64") }, askGemini) };
  });
