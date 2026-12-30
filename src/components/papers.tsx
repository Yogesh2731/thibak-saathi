import { paperTotal } from "@/domain/subsidy";
import type { Application, DealerPaper } from "@/domain/types";
import { dictionaryFor, formatDate, formatMoney, formatNumber, formatSurvey, type Lang } from "@/i18n";

export function Papers({ lang, app }: { lang: Lang; app: Application }) {
  const t = dictionaryFor(lang);
  return (
    <section>
      <h2>{t.papers.title}</h2>
      {(["land_record", "quotation"] as const).map((paper) => (
        <details key={paper} className="paper">
          <summary>{t.papers[paper]}</summary>
          <img src={`/api/papers/${app.id}/${paper}?v=${app.version}`} alt={t.papers[paper]} loading="lazy" />
        </details>
      ))}
      {app.landRecord.jointHolders && (
        <p><strong>{t.papers.consent}:</strong> {app.consentLetter ? t.rules.consent.present : t.rules.consent.missing}</p>
      )}
      {app.bill && <DealerPaperView lang={lang} title={t.papers.bill} paper={app.bill} />}
    </section>
  );
}

function DealerPaperView({ lang, title, paper }: { lang: Lang; title: string; paper: DealerPaper }) {
  const t = dictionaryFor(lang);
  return (
    <details className="paper">
      <summary>{title} <span>{formatMoney(lang, paperTotal(paper))}</span></summary>
      <dl className="facts">
        <div><dt>{t.papers.name}</dt><dd lang="mr">{paper.farmerName}</dd></div>
        <div><dt>{t.detail.survey}</dt><dd>{formatSurvey(lang, paper.surveyNumber)}</dd></div>
        <div><dt>{t.papers.date}</dt><dd>{formatDate(lang, paper.date)}</dd></div>
        <div><dt>{t.papers.dealer}</dt><dd lang="mr">{paper.dealerName}</dd></div>
        <div><dt>{t.papers.gst}</dt><dd>{paper.gstNumber ?? t.papers.missing}</dd></div>
      </dl>
      <div className="scroll">
        <table className="items">
          <thead>
            <tr><th>{t.papers.item}</th><th>{t.papers.quantity}</th><th>{t.papers.rate}</th><th>{t.papers.amount}</th></tr>
          </thead>
          <tbody>
            {paper.items.map((i) => (
              <tr key={i.id}>
                <td>{t.items[i.id].name}</td>
                <td>{formatNumber(lang, i.quantity)} {t.items[i.id].unit}</td>
                <td>{formatMoney(lang, i.rate)}</td>
                <td>{formatMoney(lang, i.quantity * i.rate)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th colSpan={3}>{t.papers.total}</th><td>{formatMoney(lang, paperTotal(paper))}</td></tr></tfoot>
        </table>
      </div>
    </details>
  );
}
