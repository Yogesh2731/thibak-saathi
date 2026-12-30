import type { Application, Category, DealerPaper, Inspection } from "./types";

/**
 * Government cost limit in rupees for drip at 1.2 m x 0.6 m spacing,
 * from the NDKSP guideline. The demo uses this one spacing only.
 */
const COST_LIMITS: [areaHa: number, rupees: number][] = [
  [0.2, 31436],
  [0.4, 57241],
  [1, 127501],
  [2, 242422],
  [3, 366950],
  [4, 495055],
  [5, 619326],
];

/**
 * The guideline lists fixed sizes only. For sizes in between we draw a straight
 * line between the two nearest rows. This is our assumption, stated in the README.
 */
export function costLimit(areaHa: number): number {
  const [firstArea, firstCost] = COST_LIMITS[0]!;
  if (areaHa <= firstArea) return Math.floor((firstCost * areaHa) / firstArea);
  for (let i = 1; i < COST_LIMITS.length; i++) {
    const [lowArea, lowCost] = COST_LIMITS[i - 1]!;
    const [highArea, highCost] = COST_LIMITS[i]!;
    if (areaHa <= highArea) {
      return Math.floor(lowCost + ((highCost - lowCost) * (areaHa - lowArea)) / (highArea - lowArea));
    }
  }
  return COST_LIMITS.at(-1)![1];
}

export function subsidyPercent(category: Category, holdingHa: number): number {
  if (category !== "general") return 90;
  return holdingHa <= 2 ? 80 : 75;
}

export const paperTotal = (paper: DealerPaper) =>
  Math.round(paper.items.reduce((sum, item) => sum + item.quantity * item.rate, 0));

/** Pays for what was really found, and never for more than was billed. */
export function verifiedCost(bill: DealerPaper, inspection: Inspection): number {
  return Math.round(
    bill.items.reduce((sum, item) => sum + Math.min(item.quantity, inspection.counted[item.id]) * item.rate, 0),
  );
}

export interface SubsidyEstimate {
  basis: "quotation" | "bill" | "farm_check";
  cost: number;
  limit: number;
  percent: number;
  amount: number;
}

export function estimateSubsidy(app: Application): SubsidyEstimate {
  const [basis, cost] =
    app.bill && app.inspection
      ? (["farm_check", verifiedCost(app.bill, app.inspection)] as const)
      : app.bill
        ? (["bill", paperTotal(app.bill)] as const)
        : (["quotation", paperTotal(app.quotation)] as const);
  const limit = costLimit(app.dripHa);
  const percent = subsidyPercent(app.category, app.holdingHa);
  return { basis, cost, limit, percent, amount: Math.floor((Math.min(cost, limit) * percent) / 100) };
}
