/**
 * রুটিনের কোন দিনটা কবে শেষ করা হয়েছে।
 * n = রুটিনের দিন (১-১৮০), d = যে ক্যালেন্ডার দিনে "পড়া শেষ" চাপা হয়েছে।
 * একই তারিখে দুই দিনের পড়া শেষ করলে দুটো আলাদা রেকর্ড হয়, তাই রুটিন থেকে পরের দিনে গেলে
 * সেই দিনের বোতাম আর আগে থেকে "শেষ" দেখায় না।
 */
export interface Finished { n: number; d: number }

/** studied = যেসব ক্যালেন্ডার দিনে পড়া হয়েছে (ধারাবাহিকতা আর ক্যালেন্ডারের জন্য) */
export function applyFinish(plan: { studied: number[]; finished: Finished[] }, n: number, day: number, on: boolean) {
  const old = plan.finished.find((f) => f.n === n);
  let finished = plan.finished.filter((f) => f.n !== n);
  let studied = plan.studied;
  if (on) {
    finished = [...finished, { n, d: day }];
    if (!studied.includes(day)) studied = [...studied, day];
  } else if (old && !finished.some((f) => f.d === old.d)) {
    // সেই তারিখে আর কোনো দিনের পড়া শেষ করা না থাকলে তারিখটাও "পড়া হয়নি" হয়ে যায়।
    studied = studied.filter((d) => d !== old.d);
  }
  return { studied, finished };
}

export const readFinished = (v: unknown): Finished[] =>
  Array.isArray(v) ? v.filter((f) => Number.isInteger(f?.n) && Number.isInteger(f?.d)).map((f) => ({ n: f.n, d: f.d })) : [];
