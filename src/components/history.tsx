import { dictionaryFor, formatDate, formatMoney, type Dictionary, type Lang } from "@/i18n";
import type { HistoryEntry } from "@/server/applications";

export function History({ lang, entries }: { lang: Lang; entries: HistoryEntry[] }) {
  const t = dictionaryFor(lang);
  return (
    <section id="history">
      <h2>{t.history.title}</h2>
      <p className="hint">{t.history.note}</p>
      <ol className="history">
        {entries.map((e) => (
          <li key={e.id}>
            <h3>{t.history[e.action]}</h3>
            <p className="history-who">
              {e.actor ? `${lang === "en" ? e.actor.nameEn : e.actor.nameMr}, ${t.roles[e.actor.role]}` : t.farmer}
              {e.details.demoFarmer && ` (${t.history.demo})`}
              <time dateTime={e.at.toISOString()}>{formatDate(lang, e.at, true)}</time>
            </p>
            {e.details.openRules && (
              <p className="history-open">
                {t.history.openRules}: {e.details.openRules.map((id) => t.rules[id].title).join(", ")}
              </p>
            )}
            {e.details.aiReading && (
              <p>{e.details.aiReading.length === 0 ? t.history.aiAgreed : t.history.aiChanged}</p>
            )}
            {e.details.aiReading && e.details.aiReading.length > 0 && (
              <ul>
                {e.details.aiReading.map((r) => (
                  <li key={r.field}>
                    {t.papers[r.field.startsWith("land") ? "land_record" : "quotation"]}, {t.reading.fields[r.field]}:{" "}
                    {t.history.aiSaid} {r.ai || t.papers.missing} → {t.history.officerSaid} {r.officer || t.papers.missing}
                  </li>
                ))}
              </ul>
            )}
            {e.reason && <blockquote>{e.reason}</blockquote>}
            {e.details.aiDraft && <p className="hint">{e.details.aiDraft === "kept" ? t.history.draftKept : t.history.draftEdited}</p>}
            {e.details.amount !== undefined && <p>{t.history.amount}: {formatMoney(lang, e.details.amount)}</p>}
            {e.details.changes && e.details.changes.length > 0 && (
              <ul>{e.details.changes.map((c, i) => <li key={i}>{describeChange(t, c)}</li>)}</ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

type Change = NonNullable<HistoryEntry["details"]["changes"]>[number];

function describeChange(t: Dictionary, c: Change): string {
  if (c.field === "items" || c.field === "clear_copy") return t.history.fields[c.field];
  if (c.field === "letter") return `${t.history.fields.letter}: ${t.history.added}`;
  return `${t.papers[c.paper]}, ${t.history.fields[c.field]}: ${c.from || t.papers.missing} → ${c.to}`;
}
