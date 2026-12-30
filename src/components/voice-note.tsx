"use client";

import { useEffect, useRef, useState } from "react";
import { dictionaryFor, fill, formatNumber, type Lang } from "@/i18n";
import { Icon } from "./icons";
import { useAi } from "./use-ai";

const MAX_SECONDS = 90;
const FORMATS = ["audio/webm", "audio/mp4", "audio/ogg"];

/** Records a spoken note and hands back written Marathi. The officer still edits the text. */
export function VoiceNote({ lang, onText }: { lang: Lang; onText: (text: string) => void }) {
  const t = dictionaryFor(lang);
  const { ask, working, error } = useAi<{ text: string }>("/api/ai/voice");
  const [seconds, setSeconds] = useState<number | null>(null);
  const [message, setMessage] = useState<"done" | "noMic" | "nothing" | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recording = seconds !== null;

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => (s ?? 0) + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    if (seconds === MAX_SECONDS) recorder.current?.stop();
  }, [seconds]);
  // Leaving the question must switch the microphone off.
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), []);

  const start = async () => {
    setMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
      const current = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64_000 });
      const chunks: Blob[] = [];
      current.ondataavailable = (e) => chunks.push(e.data);
      current.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setSeconds(null);
        const got = await ask(new Blob(chunks, { type: current.mimeType.split(";")[0] }));
        if (!got) return;
        setMessage(got.text ? "done" : "nothing");
        if (got.text) onText(got.text);
      };
      recorder.current = current;
      current.start();
      setSeconds(0);
    } catch {
      setMessage("noMic");
    }
  };

  return (
    <div className="voice">
      {recording ? (
        <button type="button" className="danger solid" onClick={() => recorder.current?.stop()}>{t.voice.stop}</button>
      ) : (
        <button type="button" onClick={() => void start()} disabled={working}><Icon name="mic" />{t.voice.start}</button>
      )}
      <p className="hint">{t.voice.privacy}</p>
      <div role="status">
        {recording && <p className="working">{fill(t.voice.recording, { n: formatNumber(lang, seconds) })}</p>}
        {working && <p className="working">{t.voice.writing}</p>}
        {error && !message && !recording && <p className="error">{t.ai.errors[error]}</p>}
        {message && !recording && !working && <p className={message === "done" ? "ai-read" : "error"}>{t.voice[message]}</p>}
      </div>
    </div>
  );
}
