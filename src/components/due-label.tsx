import { urgency } from "@/domain/priority";
import { dueText, type Lang } from "@/i18n";
import { Icon } from "./icons";

export function DueLabel({ lang, dueAt, now }: { lang: Lang; dueAt: Date | null; now: Date }) {
  if (!dueAt) return null;
  const level = urgency(dueAt, now);
  return (
    <span className={`due due-${level}`}>
      <Icon name={level === "overdue" || level === "today" ? "alert" : "clock"} />
      {dueText(lang, dueAt, now)}
    </span>
  );
}
