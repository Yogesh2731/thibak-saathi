import { namesOnPapers, type RuleResult } from "@/domain/rules";
import type { Application } from "@/domain/types";
import { dictionaryFor, fill, formatNumber, ruleText, type Lang } from "@/i18n";
import { Icon } from "./icons";

export function RuleCheck({ lang, app, rules }: { lang: Lang; app: Application; rules: RuleResult[] }) {
  const t = dictionaryFor(lang);
  const problems = rules.filter((r) => !r.ok);
  const fine = rules.filter((r) => r.ok);
  const line = (r: RuleResult) => {
    const { title, message } = ruleText(lang, r);
    return <><strong>{title}</strong> {message}</>;
  };
  return (
    <section>
      <h2>{t.rules.title}</h2>
      {problems.length === 0 ? (
        <p className="all-fine"><Icon name="check" />{t.rules.noProblems}</p>
      ) : (
        <div className="problems">
          <h3>
            <Icon name="alert" />
            {problems.length === 1 ? t.rules.problemOne : fill(t.rules.problems, { n: formatNumber(lang, problems.length) })}
          </h3>
          <ul>
            {problems.map((r) => (
              <li key={r.id}>
                <p>{line(r)}</p>
                {r.id === "names" && (
                  <table className="names">
                    <caption>{t.papers.namesTitle}</caption>
                    <tbody>
                      {namesOnPapers(app).map((n) => (
                        <tr key={n.paper}><th scope="row">{t.papers[n.paper]}</th><td lang="mr">{n.name}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className="fine-rules">
        <summary>{t.rules.okList} ({formatNumber(lang, fine.length)})</summary>
        <ul>{fine.map((r) => <li key={r.id}><Icon name="check" /><span>{line(r)}</span></li>)}</ul>
      </details>
    </section>
  );
}
