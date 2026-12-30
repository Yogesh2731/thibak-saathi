"use client";

import { useCallback, useState } from "react";
import type { AiErrorCode } from "@/ai/model";

const CODES: AiErrorCode[] = ["busy", "limit", "not_set_up", "unsafe", "failed"];

/** Calls one AI address without blocking the page. Every failure ends as a plain code, never as a crash. */
export function useAi<T>(address: string) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<AiErrorCode | null>(null);

  const ask = useCallback(async (body: object | Blob): Promise<T | null> => {
    setWorking(true);
    setError(null);
    try {
      const isBlob = body instanceof Blob;
      const response = await fetch(address, {
        method: "POST",
        headers: { "Content-Type": isBlob ? body.type : "application/json" },
        body: isBlob ? body : JSON.stringify(body),
      });
      const data = (await response.json()) as T & { error?: string };
      if (response.ok) return data;
      setError(CODES.find((c) => c === data.error) ?? "failed");
    } catch {
      setError("failed");
    } finally {
      setWorking(false);
    }
    return null;
  }, [address]);

  return { ask, working, error };
}
