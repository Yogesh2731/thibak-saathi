import type { AiAnswer } from "@/ai/answers";
import { dictionaryFor, fill, formatDate, type Lang } from "@/i18n";

/** Says honestly whether an answer is new or was saved earlier. */
export function AiSource({ lang, answer }: { lang: Lang; answer: Pick<AiAnswer<unknown>, "saved" | "at"> }) {
  const t = dictionaryFor(lang).ai;
  return (
    <p className="hint">
      {answer.saved ? fill(t.saved, { date: formatDate(lang, new Date(answer.at)) }) : t.fresh}. {t.caution}
    </p>
  );
}
