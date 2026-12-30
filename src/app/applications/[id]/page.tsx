import Link from "next/link";
import { notFound } from "next/navigation";
import { AiSummary } from "@/components/ai-summary";
import { DecisionPanel } from "@/components/decision-panel";
import { DemoFarmer } from "@/components/demo-farmer";
import { DripProgress } from "@/components/drip-progress";
import { DueLabel } from "@/components/due-label";
import { History } from "@/components/history";
import { Icon } from "@/components/icons";
import { InspectionResult } from "@/components/inspection-result";
import { PageFrame } from "@/components/page-frame";
import { PaperCheck } from "@/components/paper-check";
import { Papers } from "@/components/papers";
import { RuleCheck } from "@/components/rule-check";
import { SubsidyTable } from "@/components/subsidy-table";
import { checkRules } from "@/domain/rules";
import { STEPS, isOfficerStatus } from "@/domain/workflow";
import { estimateSubsidy } from "@/domain/subsidy";
import { dictionaryFor, fill, formatMoney, formatNumber, formatSurvey, pick, ruleText } from "@/i18n";
import { getApplication, getHistory } from "@/server/applications";
import { getDb } from "@/server/db";
import { currentLang, requireOfficer } from "@/server/session";

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const officer = await requireOfficer();
  const lang = await currentLang();
  const t = dictionaryFor(lang);
  const db = await getDb();
  const app = await getApplication(db, (await params).id);
  if (!app) notFound();
  const history = await getHistory(db, app.id);

  const now = new Date();
  const rules = checkRules(app, now);
  const { status } = app;
  const mine = isOfficerStatus(status) && STEPS[status].role === officer.role;
  const inspectHref = `/applications/${app.id}/inspection`;

  const paperCheck = (
    <PaperCheck
      key={app.version}
      lang={lang}
      id={app.id}
      version={app.version}
      form={{ name: app.formName, survey: app.surveyNumber }}
      readings={app.readings}
    />
  );

  return (
    <PageFrame lang={lang} officer={officer}>
      <Link href="/" className="back"><Icon name="back" />{t.back}</Link>
      <div className="title-row">
        <h1>{pick(lang, app.farmerName)}</h1>
        <p>{t.detail.application} {app.id}</p>
      </div>
      <p className="status-row">
        <strong>{t.status[status]}</strong>
        {isOfficerStatus(status) && <DueLabel lang={lang} dueAt={app.dueAt} now={now} />}
        {app.corrected && <span className="tag"><Icon name="loop" />{t.queue.corrected}</span>}
      </p>
      <DripProgress lang={lang} app={app} />

      {(status === "farmer_correction" || status === "farmer_installation") && (
        <DemoFarmer lang={lang} id={app.id} version={app.version} waitingFor={status} />
      )}

      {mine && status === "document_check" && (
        <section>
          <h2>{app.readings ? t.reading.checked : t.reading.title}</h2>
          {app.readings ? (
            <details>
              <summary>{t.reading.checkAgain}</summary>
              {paperCheck}
            </details>
          ) : paperCheck}
        </section>
      )}
      {mine && (status === "pre_approval" || status === "final_approval") && <AiSummary key={lang} lang={lang} id={app.id} />}

      <RuleCheck lang={lang} app={app} rules={rules} />
      {app.bill && app.inspection && (
        <InspectionResult lang={lang} app={app} inspection={app.inspection} redoHref={mine && status === "field_check" ? inspectHref : null} />
      )}

      <section>
        <h2>{t.detail.application}</h2>
        <dl className="facts">
          <div><dt>{t.detail.village}</dt><dd>{pick(lang, app.village)}</dd></div>
          <div><dt>{t.detail.survey}</dt><dd>{formatSurvey(lang, app.surveyNumber)}</dd></div>
          <div><dt>{t.detail.category}</dt><dd>{t.detail.categories[app.category]}</dd></div>
          <div><dt>{t.detail.holding}</dt><dd>{formatNumber(lang, app.holdingHa, 2)} {t.hectare}</dd></div>
          <div><dt>{t.detail.dripArea}</dt><dd>{formatNumber(lang, app.dripHa, 2)} {t.hectare}</dd></div>
        </dl>
      </section>
      <SubsidyTable lang={lang} app={app} />
      <Papers lang={lang} app={app} />
      <History lang={lang} entries={history} />

      {mine ? (
        <DecisionPanel
          key={app.version}
          lang={lang}
          id={app.id}
          version={app.version}
          step={status}
          canReturn={Boolean(STEPS[status].moves.return)}
          canReject={Boolean(STEPS[status].moves.reject)}
          problems={rules.filter((r) => !r.ok).map((r) => ({ id: r.id, message: ruleText(lang, r).message }))}
          inspectHref={status === "field_check" && !app.inspection ? inspectHref : null}
          papersUnchecked={status === "document_check" && !app.readings}
          forwardQuestion={
            status === "final_approval"
              ? fill(t.decision.confirmApprove, { amount: formatMoney(lang, estimateSubsidy(app).amount) })
              : t.decision.confirmForward
          }
        />
      ) : (
        <p className="read-only">
          {status === "approved" || status === "rejected"
            ? t.decision.finished
            : fill(t.decision.waiting, { who: isOfficerStatus(status) ? t.roles[STEPS[status].role] : t.farmer.toLowerCase() })}
        </p>
      )}
    </PageFrame>
  );
}
