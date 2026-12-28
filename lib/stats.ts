import { MARKS, SUBJECTS, type SubjectId, type Topic } from "./types";

// দিন গোনা হয় বাংলাদেশ সময়ে (UTC+6, কোনো DST নেই), ডিভাইস যেখানেই থাকুক।
const OFFSET = 6 * 3600_000;
const DAY = 86_400_000;

/** epoch ms -> বাংলাদেশের ক্যালেন্ডার দিনের ক্রমিক সংখ্যা */
export const dayOf = (ms: number) => Math.floor((ms + OFFSET) / DAY);
const asUtc = (day: number) => new Date(day * DAY);
export const ymd = (day: number) => {
  const d = asUtc(day);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() };
};
export const dayFrom = (y: number, m: number, d: number) => Date.UTC(y, m, d) / DAY;

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
export const WEEK = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

export const bn = (v: number | string) => String(v).replace(/\d/g, (c) => "০১২৩৪৫৬৭৮৯"[+c]);
/** শতাংশ: সর্বোচ্চ ১ দশমিক, যেমন "৮.৩%" */
export const pct = (n: number) => `${bn(String(Math.round(Math.min(100, Math.max(0, n)) * 10) / 10))}%`;
/** সর্বোচ্চ ২ দশমিক, বাড়তি শূন্য ছাড়া */
export const bnScore = (n: number) => bn(String(Math.round(n * 100) / 100));
export const monthName = (m: number) => MONTHS[m];
export const fmtDay = (day: number) => {
  const { y, m, d } = ymd(day);
  return `${bn(d)} ${MONTHS[m]} ${bn(y)}`;
};
export const fmtShort = (day: number) => {
  const { m, d } = ymd(day);
  return `${bn(d)} ${MONTHS[m]}`;
};
export const fmtTime = (ms: number) => {
  const d = new Date(ms + OFFSET);
  const h = d.getUTCHours();
  const part = h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
  return `${part} ${bn(h % 12 || 12)}:${bn(String(d.getUTCMinutes()).padStart(2, "0"))}`;
};
export const toInput = (ms: number) => new Date(ms + OFFSET).toISOString().slice(0, 16);
export const fromInput = (v: string) => Date.parse(`${v.slice(0, 16)}:00+06:00`);

export interface SubjectStat {
  id: SubjectId;
  name: string;
  topics: Topic[];
  done: number;
  score: number;
  /** একটি চ্যাপ্টারের নম্বর */
  each: number;
}

export function subjectStats(topics: Topic[]): SubjectStat[] {
  return SUBJECTS.map(({ id, name }) => {
    const list = topics.filter((t) => t.subject === id).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    const done = list.filter((t) => t.doneAt !== null).length;
    const each = list.length ? MARKS / list.length : 0;
    return { id, name, topics: list, done, each, score: list.length ? (MARKS * done) / list.length : 0 };
  });
}

export interface Gap { from: number; to: number; days: number }

export interface Habit {
  byDay: Map<number, Topic[]>;
  /** পড়া হয়েছে এমন দিন: "আজকের পড়া শেষ" চাপা, অথবা কোনো চ্যাপ্টারে টিক */
  active: Set<number>;
  first: number | null;
  current: number;
  best: number;
  /** গত ৩০ দিনে (শুরু থেকে) পড়ার কথা ছিল এমন দিন, আর তার মধ্যে পড়া হয়েছে */
  due: number;
  hit: number;
  gaps: Gap[];
}

/** rest = ছুটি বা বিরতির দিন; ধারাবাহিকতা ভাঙে না, গ্যাপও ধরা হয় না */
export function habit(topics: Topic[], studied: number[], today: number, start: number | null, rest: (day: number) => boolean): Habit {
  const byDay = new Map<number, Topic[]>();
  for (const t of topics) {
    if (t.doneAt === null) continue;
    const d = dayOf(t.doneAt);
    byDay.set(d, [...(byDay.get(d) ?? []), t]);
  }
  for (const l of byDay.values()) l.sort((a, b) => a.doneAt! - b.doneAt!);
  const active = new Set([...byDay.keys(), ...studied].filter((d) => d <= today));
  const h: Habit = { byDay, active, first: null, current: 0, best: 0, due: 0, hit: 0, gaps: [] };
  const first = Math.min(...active, start !== null && start <= today ? start : Infinity);
  if (!Number.isFinite(first)) return h;
  h.first = first;

  let gap: Gap | null = null;
  for (let d = first; d <= today; d++) {
    const on = active.has(d);
    const recent = d > today - 30;
    if (on) {
      h.current++;
      h.best = Math.max(h.best, h.current);
      gap = null;
      if (recent) { h.due++; h.hit++; }
    } else if (!rest(d) && d < today) {
      // আজকের দিন এখনো বাকি, তাই আজ না পড়লেও গ্যাপ ধরা হয় না।
      h.current = 0;
      if (recent) h.due++;
      if (gap) { gap.to = d; gap.days++; } else h.gaps.push((gap = { from: d, to: d, days: 1 }));
    }
  }
  h.gaps.reverse();
  return h;
}

/** শুরুর আগের দিন (০) থেকে আজ পর্যন্ত প্রতিদিনের মোট স্কোর */
export function scoreHistory(stats: SubjectStat[], h: Habit, today: number) {
  if (h.first === null) return [];
  const each = Object.fromEntries(stats.map((s) => [s.id, s.each]));
  const out = [{ day: h.first - 1, score: 0 }];
  let sum = 0;
  for (let d = h.first; d <= today; d++) {
    for (const t of h.byDay.get(d) ?? []) sum += each[t.subject];
    out.push({ day: d, score: Math.min(100, sum) });
  }
  return out;
}
