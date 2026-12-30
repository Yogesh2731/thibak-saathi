/**
 * The only file that talks to an AI service. To change the provider,
 * write another function with the AskModel shape.
 */
import { z } from "zod";

export type AiErrorCode = "busy" | "limit" | "not_set_up" | "unsafe" | "failed";

export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
  }
}

export type Part =
  | { type: "text"; text: string }
  | { type: "image"; mime_type: "image/png"; data: string }
  | { type: "audio"; mime_type: string; data: string };

export type AskModel = <T>(parts: Part[], schema: z.ZodType<T>) => Promise<{ answer: T; model: string }>;

/** Light models that answer in seconds. Each has its own free limit. */
export const READERS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;
const TIMEOUT_MS = 20_000;

/** The error text is never logged or shown, because it could repeat request details. */
function errorCode(error: unknown): AiErrorCode {
  const { status, message = "" } = (error ?? {}) as { status?: number; message?: string };
  if (status === 429 || message.startsWith("429")) return /per day/i.test(message) ? "limit" : "busy";
  if (status === 503 || message.startsWith("503") || /timed? ?out/i.test(message)) return "busy";
  return "failed";
}

export const askOne = (model: string): AskModel => async (parts, schema) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AiError("not_set_up");
  const { GoogleGenAI } = await import("@google/genai");
  const client = new GoogleGenAI({ apiKey });

  try {
    const reply = await client.interactions.create(
      {
        model,
        store: false,
        input: parts,
        response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(schema) },
      },
      { timeout: TIMEOUT_MS, maxRetries: 0 },
    );
    return { answer: schema.parse(JSON.parse(reply.output_text ?? "")), model };
  } catch (error) {
    const code = errorCode(error);
    console.warn(`AI model ${model} gave no usable answer: ${code}`);
    throw new AiError(code);
  }
};

/** Asks the first model, and the second one only when the first gives no answer. */
export const askGemini: AskModel = async (parts, schema) => {
  const [first, second] = READERS;
  try {
    return await askOne(first)(parts, schema);
  } catch (error) {
    if (error instanceof AiError && error.code === "not_set_up") throw error;
    return askOne(second)(parts, schema);
  }
};
