// ডেটা থাকে MongoDB-তে, পড়া-লেখা হয় /api/data দিয়ে। এখানে একটা ছোট স্টোর রাখা আছে:
// বদল সাথে সাথে স্ক্রিনে দেখায়, তারপর সার্ভারে পাঠায়; মাঝে মাঝে সার্ভার থেকে আবার আনে (অন্য ডিভাইসের বদল ধরতে)।
import { applyFinish, readFinished, type Finished } from "./finish";
import type { Timeline } from "./timeline";
import { SUBJECTS, type Topic } from "./types";

export interface PlanState {
  timeline: Timeline;
  /** "আজকের পড়া শেষ" চাপা দিনগুলো */
  studied: number[];
  /** রুটিনের কোন দিন কবে শেষ হয়েছে */
  finished: Finished[];
}

export type Sync = "synced" | "saving" | "offline";

class ApiError extends Error {
  constructor(public code: string, public status: number) { super(code); }
}

async function api(method: "GET" | "POST", body?: object) {
  const r = await fetch("/api/data", {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    credentials: "same-origin",
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data?.code ?? "unknown", r.status);
  return data;
}

let state: { topics: Topic[]; plan: PlanState } | null = null;
let pending = 0;
let offline = false;
const topicSubs = new Set<{ next: (t: Topic[], s: Sync) => void; fail: (e: Error) => void }>();
const planSubs = new Set<(p: PlanState | null) => void>();

const sync = (): Sync => (offline ? "offline" : pending ? "saving" : "synced");
function emit() {
  for (const s of topicSubs) if (state) s.next(state.topics, sync());
  for (const p of planSubs) p(state?.plan ?? null);
}

async function refresh() {
  try {
    const d = await api("GET");
    offline = false;
    // নিজের বদল সার্ভারে পৌঁছানোর আগে পুরনো উত্তর দিয়ে স্ক্রিন উল্টে দেওয়া যাবে না।
    if (pending === 0) state = { topics: d.topics, plan: readPlan(d) };
  } catch (e) {
    if (e instanceof ApiError) for (const s of topicSubs) s.fail(e);
    else offline = true;
  }
  emit();
}

let timer: ReturnType<typeof setInterval> | null = null;
const onWake = () => { if (document.visibilityState !== "hidden") void refresh(); };
function startPolling() {
  if (timer) return;
  timer = setInterval(onWake, 15_000);
  window.addEventListener("online", onWake);
  document.addEventListener("visibilitychange", onWake);
  void refresh();
}
function stopPolling() {
  if (topicSubs.size || planSubs.size || !timer) return;
  clearInterval(timer);
  timer = null;
  window.removeEventListener("online", onWake);
  document.removeEventListener("visibilitychange", onWake);
  state = null;
}

/** স্ক্রিনে আগে বদলায়, তারপর সার্ভারে লেখে; ভুল হলে সার্ভারের অবস্থায় ফেরে */
async function write(body: object, local?: (s: { topics: Topic[]; plan: PlanState }) => void) {
  if (state && local) local(state);
  pending++;
  emit();
  try {
    await api("POST", body);
  } finally {
    pending--;
    if (pending === 0) await refresh();
    else emit();
  }
}

/** প্রথম লগইনে বইয়ের চ্যাপ্টারগুলো বসায় (সার্ভার দেখে নেয় আগে বসানো হয়েছে কিনা) */
export async function seedOnce(_uid: string) {
  await api("POST", { op: "seed" });
  await refresh();
}

const steps = (v: unknown): Timeline =>
  Array.isArray(v) ? v.filter((s) => Number.isInteger(s?.d) && Number.isInteger(s?.n)).map((s) => ({ d: s.d, n: s.n, ...(Number.isInteger(s.r) ? { r: s.r } : {}) })) : [];
const readPlan = (v: { timeline?: unknown; studied?: unknown; finished?: unknown; planStart?: unknown } | undefined): PlanState => {
  const timeline = steps(v?.timeline);
  return {
    // আগের সংস্করণে শুধু শুরুর দিন (planStart) সেভ হতো।
    timeline: timeline.length || !Number.isInteger(v?.planStart) ? timeline : [{ d: v!.planStart as number, n: 1 }],
    studied: Array.isArray(v?.studied) ? v.studied.filter((d) => Number.isInteger(d)) : [],
    finished: readFinished(v?.finished),
  };
};

/** সার্ভারের উত্তর আসার আগে null দেয় */
export function watchPlan(_uid: string, next: (p: PlanState | null) => void) {
  planSubs.add(next);
  next(state?.plan ?? null);
  startPolling();
  return () => { planSubs.delete(next); stopPolling(); };
}

export function watchTopics(_uid: string, next: (t: Topic[], sync: Sync) => void, fail: (e: Error) => void) {
  const sub = { next, fail };
  topicSubs.add(sub);
  if (state) next(state.topics, sync());
  startPolling();
  return () => { topicSubs.delete(sub); stopPolling(); };
}

const putTopic = (s: { topics: Topic[] }, t: Topic) => { s.topics = [...s.topics.filter((x) => x.id !== t.id), t]; };

// নিচের প্রতিশ্রুতিগুলো সার্ভার নিশ্চিত করলে শেষ হয়; UI অপেক্ষা করে না, শুধু ভুল ধরলে জানায়।
export const setTimeline = (_uid: string, timeline: Timeline) =>
  write({ op: "setTimeline", timeline }, (s) => { s.plan = { ...s.plan, timeline }; });
/** রুটিনের n-তম দিনের পড়া আজ (day) শেষ হলো, বা শেষ চিহ্ন তুলে নেওয়া হলো */
export const setFinished = (_uid: string, n: number, day: number, on: boolean) =>
  write({ op: "setFinished", n, day, on }, (s) => { s.plan = { ...s.plan, ...applyFinish(s.plan, n, day, on) }; });
export const setDone = (_uid: string, id: string, doneAt: number | null) =>
  write({ op: "setDone", id, doneAt }, (s) => { s.topics = s.topics.map((t) => (t.id === id ? { ...t, doneAt } : t)); });
export const saveTopic = (_uid: string, t: Topic) => write({ op: "saveTopic", topic: t }, (s) => putTopic(s, t));
export const removeTopic = (_uid: string, id: string) =>
  write({ op: "removeTopic", id }, (s) => { s.topics = s.topics.filter((t) => t.id !== id); });
export const newId = (_uid: string) => {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => abc[b % abc.length]).join("");
};
export const saveMany = (_uid: string, topics: Topic[]) =>
  write({ op: "saveMany", topics }, (s) => { for (const t of topics) putTopic(s, t); });

/**
 * সব টিক, তারিখ, এডিট আর রুটিনের শুরুর দিন মুছে প্রথম দিনের অবস্থায় ফেরায়।
 * সার্ভার আগে পাসওয়ার্ড মিলিয়ে নেয়; না মিললে code "auth/invalid-credential" দিয়ে ভুল ছোড়ে।
 */
export const resetAll = (_uid: string, password: string) => write({ op: "reset", password });

export interface Backup extends PlanState { topics: Topic[] }
export const restorePlan = (_uid: string, { timeline, studied, finished }: PlanState) =>
  write({ op: "restorePlan", timeline, studied, finished }, (s) => { s.plan = { timeline, studied, finished }; });
export const toBackup = (b: Backup) => JSON.stringify({ app: "prostuti-100", version: 3, ...b }, null, 2);

/** ব্যাকআপ ফাইল যাচাই করে; গড়বড় থাকলে কিছুই না লিখে ভুল জানায় */
export function parseBackup(text: string): Backup {
  const bad = () => new Error("এটা এই অ্যাপের ব্যাকআপ ফাইল নয়, অথবা ফাইলটা নষ্ট।");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw bad(); }
  const list = (raw as { app?: unknown; topics?: unknown } | null)?.topics;
  if ((raw as { app?: unknown } | null)?.app !== "prostuti-100" || !Array.isArray(list) || list.length > 2000) throw bad();
  const str = (v: unknown, max: number) => typeof v === "string" && v.length <= max;
  const topics = list.map((t: Topic) => {
    const ok =
      t && typeof t === "object" && typeof t.id === "string" && /^[\w-]{1,64}$/.test(t.id) && SUBJECTS.some((s) => s.id === t.subject) &&
      Number.isFinite(t.order) && str(t.no, 200) && str(t.section, 200) &&
      Array.isArray(t.items) && t.items.length <= 100 && t.items.every((i) => str(i, 1000)) &&
      (t.doneAt === null || Number.isFinite(t.doneAt));
    if (!ok) throw bad();
    return { id: t.id, subject: t.subject, order: t.order, no: t.no, items: t.items, section: t.section, doneAt: t.doneAt };
  });
  return { topics, ...readPlan(raw as object) };
}
