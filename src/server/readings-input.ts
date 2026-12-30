import { readNumber } from "@/domain/text";
import type { PaperReadings, ReadingField } from "@/domain/types";

export const READING_FIELDS: ReadingField[] = ["land_name", "land_survey", "land_area", "quote_name", "quote_survey", "quote_gst"];

/** Never trusts what the browser sends. Only the GST number may be left empty without a mark. */
export function parseReadings(input: unknown): PaperReadings | null {
  const given = (input ?? {}) as { values?: Partial<Record<ReadingField, unknown>>; unreadable?: unknown };
  const marked = Array.isArray(given.unreadable) ? given.unreadable : [];
  const unreadable = READING_FIELDS.filter((f) => marked.includes(f));
  const values = {} as Record<ReadingField, string>;
  for (const field of READING_FIELDS) {
    const value = given.values?.[field];
    if (typeof value !== "string" || value.length > 120) return null;
    values[field] = unreadable.includes(field) ? "" : value.normalize("NFC").replace(/\s+/g, " ").trim();
    if (values[field] === "" && field !== "quote_gst" && !unreadable.includes(field)) return null;
  }
  if (values.land_area && readNumber(values.land_area) === null) return null;
  return { values, unreadable };
}

/** A page left open for over an hour says nothing about the work, so it is not counted. */
export function parseCheckSeconds(value: unknown): number | undefined {
  return typeof value === "number" && value > 0 && value <= 3600 ? Math.round(value) : undefined;
}
