import { daysUntil } from "./dates";

export type Urgency = "overdue" | "today" | "soon" | "normal";

const SOON_DAYS = 3;

export function urgency(dueAt: Date | null, now: Date): Urgency {
  if (!dueAt) return "normal";
  const days = daysUntil(dueAt, now);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return days <= SOON_DAYS ? "soon" : "normal";
}

interface Queued {
  id: string;
  dueAt: Date | null;
  corrected: boolean;
}

/** Nearest (or most overdue) deadline first. On the same day, corrected applications go ahead. */
export function byPriority(now: Date) {
  return (a: Queued, b: Queued): number => {
    const dayA = a.dueAt ? daysUntil(a.dueAt, now) : Number.MAX_SAFE_INTEGER;
    const dayB = b.dueAt ? daysUntil(b.dueAt, now) : Number.MAX_SAFE_INTEGER;
    return dayA - dayB || Number(b.corrected) - Number(a.corrected) || a.id.localeCompare(b.id);
  };
}
