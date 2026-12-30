import Link from "next/link";
import { DueLabel } from "@/components/due-label";
import { Icon } from "@/components/icons";
import { PageFrame } from "@/components/page-frame";
import { ResetDemo } from "@/components/reset-demo";
import { byPriority, urgency } from "@/domain/priority";
import { checkRules } from "@/domain/rules";
import type { Application } from "@/domain/types";
import { stepForRole } from "@/domain/workflow";
import { dictionaryFor, formatNumber, pick, ruleText, type Dictionary, type Lang } from "@/i18n";
import { listApplications } from "@/server/applications";
import { getDb } from "@/server/db";
import { currentLang, requireOfficer } from "@/server/session";

type View = keyof Dictionary["queue"]["views"];
const VIEWS: View[] = ["mine", "others", "done"];

const isDone = (app: Application) => app.status === "approved" || app.status === "rejected";

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ view?: string; done?: string }> }) {
  const officer = await requireOfficer();
  const lang = await currentLang();
  const t = dictionaryFor(lang);
  const now = new Date();
  const { view: wanted, done: justChangedId } = await searchParams;
  const view = VIEWS.find((v) => v === wanted) ?? "mine";

  const apps = (await listApplications(await getDb())).sort(byPriority(now));
  const mine = apps.filter((a) => a.status === stepForRole(officer.role));
  const done = apps.filter(isDone);
  const lists: Record<View, Application[]> = {
    mine,
    others: apps.filter((a) => !mine.includes(a) && !done.includes(a)),
    done,
  };
  const count = (level: string) => mine.filter((a) => urgency(a.dueAt, now) === level).length;
  const justChanged = apps.find((a) => a.id === justChangedId);

  return (
    <PageFrame lang={lang} officer={officer}>
      {justChanged && (
        <p className="notice" role="status">
          <Icon name="check" />
          {justChanged.id}, {pick(lang, justChanged.farmerName)}: {t.status[justChanged.status]}
        </p>
      )}
      <div className="title-row">
        <h1>{t.queue.title}</h1>
        <Link href="/impact" className="title-link">{t.impact.open}</Link>
      </div>
      <dl className="counts">
        <div className={count("overdue") ? "count-overdue" : undefined}><dt>{t.queue.overdue}</dt><dd>{formatNumber(lang, count("overdue"))}</dd></div>
        <div className={count("today") ? "count-today" : undefined}><dt>{t.queue.today}</dt><dd>{formatNumber(lang, count("today"))}</dd></div>
        <div><dt>{t.queue.total}</dt><dd>{formatNumber(lang, mine.length)}</dd></div>
      </dl>

      <nav className="views">
        {VIEWS.map((v) => (
          <Link key={v} href={v === "mine" ? "/" : `/?view=${v}`} aria-current={v === view ? "page" : undefined}>
            {t.queue.views[v]} ({formatNumber(lang, lists[v].length)})
          </Link>
        ))}
      </nav>
      {view === "mine" && mine.length > 0 && <p className="hint">{t.queue.order}</p>}

      {lists[view].length === 0 ? (
        <p className="empty">{view === "mine" ? t.queue.empty : t.queue.emptyOther}</p>
      ) : (
        <ul className="queue">
          {lists[view].map((app) => <QueueItem key={app.id} app={app} lang={lang} now={now} view={view} />)}
        </ul>
      )}
      <ResetDemo lang={lang} />
    </PageFrame>
  );
}

function QueueItem({ app, lang, now, view }: { app: Application; lang: Lang; now: Date; view: View }) {
  const t = dictionaryFor(lang);
  const problems = checkRules(app, now).filter((r) => !r.ok);
  return (
    <li className={view === "mine" ? `queue-${urgency(app.dueAt, now)}` : undefined}>
      <Link href={`/applications/${app.id}`}>
        <span className="queue-name">{pick(lang, app.farmerName)}</span>
        <span className="queue-place">
          {pick(lang, app.village)}, {formatNumber(lang, app.dripHa, 2)} {t.hectare} <small>{app.id}</small>
        </span>
        {view === "mine" ? (
          <>
            <DueLabel lang={lang} dueAt={app.dueAt} now={now} />
            {app.corrected && <span className="tag"><Icon name="loop" />{t.queue.corrected}</span>}
            <span className="queue-look">
              {problems.length > 0 ? `${t.queue.look}: ${problems.map((r) => ruleText(lang, r).title).join(", ")}` : t.queue.clean}
            </span>
          </>
        ) : (
          <span className="queue-look">{t.status[app.status]}</span>
        )}
      </Link>
    </li>
  );
}
