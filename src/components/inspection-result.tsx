import Link from "next/link";
import { quantityRows } from "@/domain/rules";
import type { Application, Inspection } from "@/domain/types";
import { dictionaryFor, formatNumber, type Lang } from "@/i18n";

interface Props {
  lang: Lang;
  app: Application;
  inspection: Inspection;
  redoHref: string | null;
}

export function InspectionResult({ lang, app, inspection, redoHref }: Props) {
  const t = dictionaryFor(lang);
  const { lat, lng, demo } = inspection.location;
  return (
    <section>
      <h2>{t.inspection.result}</h2>
      <div className="scroll">
        <table className="items">
          <thead><tr><th>{t.papers.item}</th><th>{t.inspection.billed}</th><th>{t.inspection.counted}</th></tr></thead>
          <tbody>
            {quantityRows(app).map((r) => (
              <tr key={r.id} className={r.counted < r.billed ? "short" : undefined}>
                <td>{t.items[r.id].name} ({t.items[r.id].unit})</td>
                <td>{formatNumber(lang, r.billed)}</td>
                <td>{formatNumber(lang, r.counted)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figure className="farm-photo">
        {/* A plain img: the photo sits behind the login, so Next.js cannot resize it. */}
        <img src={`/api/photos/${inspection.photoId}`} alt={t.inspection.photo} />
        <figcaption>
          {t.inspection.locationSaved}: {lat.toFixed(5)}, {lng.toFixed(5)} {demo && `(${t.inspection.demoValue})`}
        </figcaption>
      </figure>
      {inspection.note && <p><strong>{t.inspection.noteTitle}:</strong> {inspection.note}</p>}
      {redoHref && <Link href={redoHref} className="button">{t.decision.inspectAgain}</Link>}
    </section>
  );
}
