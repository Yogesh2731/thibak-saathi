"use client";

import { useActionState } from "react";
import { dictionaryFor, type Lang } from "@/i18n";
import { farmerRespondsAction } from "@/server/actions";
import { Icon } from "./icons";

interface Props {
  lang: Lang;
  id: string;
  version: number;
  waitingFor: "farmer_correction" | "farmer_installation";
}

export function DemoFarmer({ lang, id, version, waitingFor }: Props) {
  const t = dictionaryFor(lang);
  const [error, respond, busy] = useActionState(farmerRespondsAction, null);
  const correcting = waitingFor === "farmer_correction";
  return (
    <form action={respond} className="demo-farmer">
      <h2><Icon name="farmer" />{t.demoFarmer.title}</h2>
      <p>{correcting ? t.demoFarmer.correction : t.demoFarmer.installation}</p>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      {error && <p className="error" role="alert">{t.errors[error]}</p>}
      <button disabled={busy}>
        {busy ? t.decision.working : correcting ? t.demoFarmer.sendCorrection : t.demoFarmer.sendBill}
      </button>
    </form>
  );
}
