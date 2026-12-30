import { estimateSubsidy } from "@/domain/subsidy";
import type { Application } from "@/domain/types";
import { dictionaryFor, formatMoney, formatNumber, type Lang } from "@/i18n";

export function SubsidyTable({ lang, app }: { lang: Lang; app: Application }) {
  const t = dictionaryFor(lang).subsidy;
  const e = estimateSubsidy(app);
  const approved = app.approvedAmount !== null;
  return (
    <section>
      <h2>{t.title}</h2>
      <table className="sum">
        <tbody>
          <tr><th scope="row">{t.basis[e.basis]}</th><td>{formatMoney(lang, e.cost)}</td></tr>
          <tr><th scope="row">{t.limit}</th><td>{formatMoney(lang, e.limit)}</td></tr>
          <tr><th scope="row">{t.percent}</th><td>{formatNumber(lang, e.percent)}%</td></tr>
          <tr className="sum-total">
            <th scope="row">{approved ? t.approved : t.amount}</th>
            <td>{formatMoney(lang, app.approvedAmount ?? e.amount)}</td>
          </tr>
        </tbody>
      </table>
      <p className="hint">{t.how}</p>
    </section>
  );
}
