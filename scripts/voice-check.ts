/** Speaks a made-up Marathi note with a Gemini voice, then checks how well the app writes it down. */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { askGemini } from "@/ai/model";
import { writeDownVoice } from "@/ai/write";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const NOTE = "लॅटरल पाचशे मीटर ऐवजी चारशे वीस मीटर आढळली. फिल्टर बसवला आहे, पण एका ठिकाणी पाणी गळत आहे. शेतकऱ्याला दुरुस्त करायला सांगितले आहे.";
const VOICE_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];

function wav(pcm: Buffer, rate: number): Buffer {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

async function speak(): Promise<Buffer> {
  for (const model of VOICE_MODELS) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(), "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: NOTE }] }], generationConfig: { responseModalities: ["AUDIO"] } }),
      signal: AbortSignal.timeout(30_000),
    }).catch(() => null);
    const body = response?.ok ? await response.json() : null;
    const audio = body?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData)?.inlineData;
    if (audio) return wav(Buffer.from(audio.data, "base64"), Number(/rate=(\d+)/.exec(audio.mimeType)?.[1] ?? 24_000));
    console.log(model, "gave no speech", response?.status ?? "timeout");
  }
  throw new Error("No voice model answered");
}

const silence = wav(Buffer.alloc(24_000 * 2 * 2), 24_000);
const speech = await speak();
// Kept outside git, so the same recording can be played to the app in a browser.
mkdirSync("ai-test/results", { recursive: true });
writeFileSync("ai-test/results/voice-note.wav", speech);
const time = async (audio: Buffer) => {
  const started = Date.now();
  const text = await writeDownVoice({ type: "audio/wav", base64: audio.toString("base64") }, askGemini);
  return `${((Date.now() - started) / 1000).toFixed(1)}s "${text}"`;
};
console.log("spoken :", NOTE);
const [spoken, quiet] = await Promise.allSettled([time(speech), time(silence)]);
console.log("written:", spoken.status === "fulfilled" ? spoken.value : spoken.reason.message);
console.log("silence:", quiet.status === "fulfilled" ? quiet.value : quiet.reason.message);
process.exit(0);
