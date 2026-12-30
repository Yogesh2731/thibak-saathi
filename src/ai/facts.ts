import { checkRules, quantityRows } from "@/domain/rules";
import { estimateSubsidy } from "@/domain/subsidy";
import type { Application } from "@/domain/types";
import { dictionaryFor, fill, formatDate, pick, ruleText, type Lang } from "@/i18n";
import type { HistoryEntry } from "@/server/applications";

const yearsSince = (date: string, now: Date) => Math.floor((now.getTime() - new Date(date).getTime()) / (365.25 * 86_400_000));

/**
 * Everything the AI may use for a summary, and nothing else. Dates are left out,
 * so the same case always gives the same facts and a saved answer can be reused.
 */
export function factsFor(app: Application, history: HistoryEntry[], lang: Lang, now: Date): string {
  const t = dictionaryFor(lang);
  const rules = checkRules(app, now).map((rule) => {
    const { title, message } = ruleText(lang, rule);
    const date = rule.values?.date;
    if (typeof date !== "string") return { ok: rule.ok, title, message };
    return { ok: rule.ok, title, message: message.replace(formatDate(lang, date), "…"), yearsAgo: yearsSince(date, now) };
  });
  return JSON.stringify(
    {
      farmer: pick(lang, app.farmerName),
      village: pick(lang, app.village),
      category: t.detail.categories[app.category],
      totalLandHectares: app.holdingHa,
      dripAreaHectares: app.dripHa,
      currentStep: t.status[app.status],
      rulesThatMatch: rules.filter((r) => r.ok),
      openProblems: rules.filter((r) => !r.ok),
      subsidyInRupees: estimateSubsidy(app),
      farmCheck: app.inspection && {
        material: quantityRows(app).map((r) => ({ item: t.items[r.id].name, unit: t.items[r.id].unit, billed: r.billed, found: r.counted, missing: Math.max(0, r.billed - r.counted) })),
        note: app.inspection.note,
      },
      historyOldestFirst: [...history].reverse().map((h) => ({
        what: t.history[h.action],
        by: h.actor ? t.roles[h.actor.role] : t.farmer,
        ...(h.reason && { note: h.reason }),
        ...(h.details.openRules && { sentForwardWithOpenProblems: h.details.openRules.map((id) => t.rules[id].title) }),
      })),
    },
    null,
    1,
  );
}

/** The open problems in Marathi, for drafting a reason the farmer will read. */
export function problemsInMarathi(app: Application, now: Date): string[] {
  const { suggestions } = dictionaryFor("mr");
  return checkRules(app, now)
    .filter((r) => !r.ok)
    .map((r) => {
      const { title, message } = ruleText("mr", r);
      return fill("{title}: {message} {advice}", { title, message, advice: suggestions[r.id] });
    });
}
