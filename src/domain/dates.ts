/** Deadlines are counted in calendar days in India, wherever the server runs. */
const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const indiaDayNumber = (date: Date) => Math.floor((date.getTime() + IST_OFFSET_MS) / DAY_MS);

/** 0 means today, negative means the deadline has passed. */
export function daysUntil(due: Date, now: Date): number {
  return indiaDayNumber(due) - indiaDayNumber(now);
}

export function indiaDate(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Moves a YYYY-MM-DD date by whole years. */
export function addYears(date: string, years: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString().slice(0, 10);
}
