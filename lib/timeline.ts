import { PLAN } from "./routine";

/**
 * রুটিনের ইতিহাস। প্রতিটি ধাপ বলে: ক্যালেন্ডারের d দিন থেকে রুটিনের n-তম দিন, তারপর রোজ এক করে বাড়ে।
 * n = 0 মানে বিরতি, আর r হলো ফিরে এলে যে দিন থেকে শুরু হবে।
 * পুরনো ধাপ মোছা হয় না, তাই বিরতির পরও আগের দিনগুলোর হিসাব ঠিক থাকে।
 */
export interface Step { d: number; n: number; r?: number }
export type Timeline = Step[];

const stepAt = (t: Timeline, day: number) => t.findLast((s) => s.d <= day);
const cut = (t: Timeline, day: number) => t.filter((s) => s.d < day);

export type Status =
  | { kind: "none" }
  | { kind: "soon"; start: number }
  | { kind: "paused"; resume: number }
  | { kind: "on"; n: number; pauseNext: boolean }
  | { kind: "over" };

export function statusOf(t: Timeline, today: number): Status {
  if (!t.length) return { kind: "none" };
  const s = stepAt(t, today);
  if (!s) return { kind: "soon", start: t[0].d };
  if (s.n === 0) return { kind: "paused", resume: s.r ?? 1 };
  const n = s.n + today - s.d;
  return n > PLAN.length ? { kind: "over" } : { kind: "on", n, pauseNext: t.some((x) => x.d > today && x.n === 0) };
}

export const startOn = (day: number): Timeline => [{ d: day, n: 1 }];
export const jumpTo = (t: Timeline, today: number, n: number): Timeline => [...cut(t, today), { d: today, n }];

/** from = আজ (আজকের পড়া বাকি) অথবা কাল (আজকের পড়া শেষ) */
export function pauseFrom(t: Timeline, from: number): Timeline {
  const s = stepAt(t, from);
  if (!s || s.n === 0) return t;
  return [...cut(t, from), { d: from, n: 0, r: Math.min(PLAN.length, s.n + from - s.d) }];
}

export function resume(t: Timeline, today: number): Timeline {
  const last = t.at(-1);
  if (!last || last.n !== 0) return t;
  // বিরতি শুরুই হয়নি বা আজই হয়েছে: শুধু তুলে নিলেই আগের হিসাব চলে।
  if (last.d >= today && t.length > 1 && t.at(-2)!.d < last.d) return t.slice(0, -1);
  return [...cut(t, today), { d: today, n: last.r ?? 1 }];
}

/** রুটিনের n-তম দিন কোন তারিখে; বিরতি থাকলে সামনের দিনের তারিখ জানা যায় না */
export function dateOf(t: Timeline, n: number): number | null {
  for (let i = t.length - 1; i >= 0; i--) {
    const s = t[i], next = t[i + 1];
    if (s.n === 0 || n < s.n) continue;
    const day = s.d + n - s.n;
    if (!next || day < next.d) return day;
  }
  return null;
}

/** ছুটি বা বিরতির দিন: না পড়লেও গ্যাপ নয় */
export function isRest(t: Timeline, day: number) {
  const s = stepAt(t, day);
  if (!s) return false;
  return s.n === 0 || PLAN[s.n + day - s.d - 1]?.kind === "off";
}
