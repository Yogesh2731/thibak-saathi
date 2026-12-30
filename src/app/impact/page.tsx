import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageFrame } from "@/components/page-frame";
import { measureImpact } from "@/domain/impact";
import { OFFICER_DAYS } from "@/domain/workflow";
import { dictionaryFor, fill, formatNumber } from "@/i18n";
import { countSummaryRatings, listApplications, listImpactEvents } from "@/server/applications";
import { getDb } from "@/server/db";
import { currentLang, requireOfficer } from "@/server/session";

export default async function ImpactPage() {
  const officer = await requireOfficer();
  const lang = await currentLang();
  const all = dictionaryFor(lang);
  const t = all.impact;
  const db = await getDb();
  const [events, apps, ratings] = await Promise.all([listImpactEvents(db), listApplications(db), countSummaryRatings(db)]);
  const { steps, approved, returns, paperChecks, drafts } = measureImpact(events, apps, new Date());

  const number = (n: number) => formatNumber(lang, Math.round(n * 10) / 10);
  const days = (n: number | null) => (n === null ? null : fill(t.days, { n: number(n) }));
  const minutes = (n: number | null) => (n === null ? null : fill(t.minutes, { n: number(n) }));
  /** "3 of 12", or nothing when there is nothing to count from. */
  const share = (n: number, total: number) => (total === 0 ? null : fill(t.outOf, { n: number(n), total: number(total) }));

  return (
    <PageFrame lang={lang} officer={officer}>
      <Link href="/" className="back"><Icon name="back" />{all.back}</Link>
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
      <p className="caution">{t.demo}</p>

      <section>
        <h2>{t.time.title}</h2>
        <table className="steps-table">
          <thead>
            <tr>
              <th scope="col">{t.time.step}</th>
              <th scope="col">{t.time.median}</th>
              <th scope="col">{t.time.onTime}</th>
              <th scope="col">{t.time.overdue}</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.step}>
                <th scope="row">{all.steps[s.step]}</th>
                <td>{days(s.medianDays) ?? t.none}</td>
                <td>{share(s.onTime, s.decisions) ?? t.none}</td>
                <td>{number(s.overdueNow)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Measures none={t.none} rows={[
          [t.time.approved, number(approved.count)],
          [t.time.whole, days(approved.medianDays)],
        ]} />
        <p className="hint">{fill(t.time.help, { limit: number(OFFICER_DAYS) })}</p>
      </section>

      <section>
        <h2>{t.returns.title}</h2>
        <Measures none={t.none} rows={[
          [t.returns.checked, number(returns.checked)],
          [t.returns.once, share(returns.once, returns.checked)],
          [t.returns.moreThanOnce, share(returns.moreThanOnce, returns.checked)],
          [t.returns.byNextOfficer, share(returns.byNextOfficer, returns.checked)],
        ]} />
        <p className="hint">{t.returns.help}</p>
      </section>

      <section>
        <h2>{t.ai.title}</h2>
        <Measures none={t.none} rows={[
          [t.ai.read, paperChecks.aiFields === 0 ? null : number(paperChecks.aiFields)],
          [t.ai.corrected, share(paperChecks.corrected, paperChecks.aiFields)],
          [t.ai.sureButWrong, share(paperChecks.correctedWhenSure, paperChecks.aiFields)],
          [t.ai.minutesWithAi, minutes(paperChecks.minutesWithAi)],
          [t.ai.minutesByHand, minutes(paperChecks.minutesByHand)],
          [t.ai.summaries, share(ratings.right, ratings.right + ratings.wrong)],
          [t.ai.drafts, share(drafts.kept, drafts.kept + drafts.edited)],
        ]} />
        <p className="hint">{t.ai.tryIt}</p>
      </section>

      <section>
        <h2>{t.plan.title}</h2>
        <ol className="plan">{t.plan.points.map((point) => <li key={point}>{point}</li>)}</ol>
        <p>{t.plan.limit}</p>
      </section>
    </PageFrame>
  );
}

function Measures({ rows, none }: { rows: [label: string, value: string | null][]; none: string }) {
  return (
    <dl className="measures">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={value === null ? "unmeasured" : undefined}>{value ?? none}</dd>
        </div>
      ))}
    </dl>
  );
}
