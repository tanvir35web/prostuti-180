import raw from "./routine-data.json";
import { bn } from "./stats";
import type { SubjectId } from "./types";

/** রুটিনের একটা কাজ। s থাকলে বিষয়ের পড়া, না থাকলে t হলো কাজের নাম। */
export interface Block {
  /** কত মিনিট */
  m: number;
  s?: SubjectId;
  t?: string;
  /** লেকচারের id (lib/seed.ts) */
  r?: string[];
  /** আজকের অংশ বা নির্দেশ */
  d?: string;
  /** এই দিনে লেকচারটা শেষ হয় */
  last?: boolean;
  /** রিভিশন: রুটিনের n-তম দিনের পড়া */
  g?: { t: string; n: number }[];
}

export interface PlanDay {
  n: number;
  kind: "study" | "exam" | "off";
  title: string;
  blocks: Block[];
  exam?: { note: string; r: string[] | "all" };
}

export const PLAN = raw as unknown as PlanDay[];
export const DAYS = PLAN.length;
export const WEEKS = Math.ceil(DAYS / 7);

export const phaseOf = (n: number) =>
  n <= 112 ? "নতুন পড়া" : n <= 140 ? "দ্বিতীয় রিভিশন ও লিখিত" : n <= 175 ? "মডেল টেস্ট ও ভাইভা" : "শেষ প্রস্তুতি";

export const fmtMin = (m: number) => {
  const h = Math.floor(m / 60), r = m % 60;
  return [h && `${bn(h)} ঘণ্টা`, r && `${bn(r)} মিনিট`].filter(Boolean).join(" ");
};

/** রুটিন অনুযায়ী n-তম দিনের আগেই যেসব লেকচার শেষ হওয়ার কথা */
export const dueBefore = (n: number) =>
  PLAN.filter((d) => d.n < n).flatMap((d) => d.blocks.flatMap((b) => (b.last && b.r ? b.r : [])));
