import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { InspectionForm } from "@/components/inspection-form";
import { PageFrame } from "@/components/page-frame";
import { dictionaryFor, formatSurvey, pick } from "@/i18n";
import { getApplication } from "@/server/applications";
import { getDb } from "@/server/db";
import { currentLang, requireOfficer } from "@/server/session";

export default async function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  const officer = await requireOfficer();
  const lang = await currentLang();
  const t = dictionaryFor(lang);
  const app = await getApplication(await getDb(), (await params).id);
  if (!app) notFound();
  if (app.status !== "field_check" || officer.role !== "deputy" || !app.bill) redirect(`/applications/${app.id}`);
  return (
    <PageFrame lang={lang} officer={officer}>
      <Link href={`/applications/${app.id}`} className="back"><Icon name="back" />{t.detail.application} {app.id}</Link>
      <h1>{t.inspection.title}</h1>
      <p className="lead">{pick(lang, app.farmerName)}, {pick(lang, app.village)}</p>
      <InspectionForm
        lang={lang}
        id={app.id}
        version={app.version}
        survey={formatSurvey(lang, app.surveyNumber)}
        billed={app.bill.items.map((i) => ({ id: i.id, quantity: i.quantity }))}
      />
    </PageFrame>
  );
}
