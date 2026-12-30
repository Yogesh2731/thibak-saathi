import { daysUntil } from "@/domain/dates";
import type { RuleResult } from "@/domain/rules";
import { toLatinDigits } from "@/domain/text";
import type { Bilingual } from "@/domain/types";
import { en } from "./en";
import { mr, type Dictionary } from "./mr";

export type Lang = "mr" | "en";
export type { Dictionary };

export const dictionaryFor = (lang: Lang): Dictionary => (lang === "en" ? en : mr);

const locale = (lang: Lang) => (lang === "en" ? "en-IN" : "mr-IN-u-nu-deva");

/** Puts values into text such as "{n} days left". */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

export const formatNumber = (lang: Lang, n: number, decimals = 0) =>
  n.toLocaleString(locale(lang), { minimumFractionDigits: decimals, maximumFractionDigits: Math.max(decimals, 2) });

export const formatMoney = (lang: Lang, rupees: number) => `₹${formatNumber(lang, rupees)}`;

export function formatDate(lang: Lang, date: Date | string, withTime = false): string {
  const value = typeof date === "string" ? new Date(`${date}T00:00:00+05:30`) : date;
  return value.toLocaleString(locale(lang), {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    // The 24-hour clock in Marathi, because the default mixes in an English "PM".
    ...(withTime && { hour: "numeric", minute: "2-digit", hourCycle: lang === "en" ? "h12" : "h23" }),
  });
}

export const pick = (lang: Lang, text: Bilingual) => text[lang];

/** Survey numbers are stored in Marathi digits. */
export const formatSurvey = (lang: Lang, survey: string) => (lang === "en" ? toLatinDigits(survey) : survey);

export function dueText(lang: Lang, dueAt: Date, now: Date): string {
  const t = dictionaryFor(lang).due;
  const days = daysUntil(dueAt, now);
  if (days === 0) return t.today;
  if (days === 1) return t.tomorrow;
  if (days === -1) return t.overdueOne;
  return fill(days < 0 ? t.overdue : t.left, { n: formatNumber(lang, Math.abs(days)) });
}

export function ruleText(lang: Lang, rule: RuleResult): { title: string; message: string } {
  const texts = dictionaryFor(lang).rules[rule.id] as Record<string, string>;
  const values = Object.fromEntries(
    Object.entries(rule.values ?? {}).map(([key, value]) => [
      key,
      typeof value === "number" ? formatNumber(lang, value, 2) : formatDate(lang, value),
    ]),
  );
  return { title: texts.title!, message: fill(texts[rule.message] ?? rule.message, values) };
}
