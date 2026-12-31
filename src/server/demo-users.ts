import type { Role } from "@/domain/types";

/** Made-up officers. The username is the id. */
export const DEMO_USERS: { id: string; role: Role; nameMr: string; nameEn: string }[] = [
  { id: "sahayyak", role: "assistant", nameMr: "मीना शिंदे", nameEn: "Meena Shinde" },
  { id: "taluka", role: "taluka", nameMr: "अनिल मोरे", nameEn: "Anil More" },
  { id: "upkrushi", role: "deputy", nameMr: "स्नेहा काळे", nameEn: "Sneha Kale" },
  { id: "upvibhag", role: "subdivision", nameMr: "विजय देशमुख", nameEn: "Vijay Deshmukh" },
];

/** Public on purpose: it opens made-up data only, and reviewers need it. */
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD?.trim() || "thibak-2027";
