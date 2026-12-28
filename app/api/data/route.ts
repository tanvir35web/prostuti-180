import { NextResponse } from "next/server";
import { checkPassword, currentUser, noteFail, clearFails, sameOrigin, tooMany } from "@/lib/server/auth";
import { topics, users, type TopicDoc } from "@/lib/server/mongo";
import { applyFinish, readFinished } from "@/lib/finish";
import { SEED } from "@/lib/seed";
import type { Timeline } from "@/lib/timeline";
import { SUBJECTS, type Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

const bad = (code = "invalid", status = 400) => NextResponse.json({ code }, { status });
const MAX_TOPICS = 2000;

// firestore.rules-এ যে যাচাই ছিল, সেটাই এখানে।
const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const isInt = (v: unknown): v is number => Number.isInteger(v);
function topic(v: unknown): Topic | null {
  const t = v as Topic;
  const ok =
    !!t && typeof t === "object" && str(t.id, 64) && /^[\w-]{1,64}$/.test(t.id) && SUBJECTS.some((s) => s.id === t.subject) &&
    Number.isFinite(t.order) && str(t.no, 200) && str(t.section, 200) &&
    Array.isArray(t.items) && t.items.length <= 100 && t.items.every((i) => str(i, 1000)) &&
    (t.doneAt === null || Number.isFinite(t.doneAt));
  return ok ? { id: t.id, subject: t.subject, order: t.order, no: t.no, items: t.items, section: t.section, doneAt: t.doneAt } : null;
}
function timeline(v: unknown): Timeline | null {
  if (!Array.isArray(v) || v.length > 1000) return null;
  if (!v.every((s) => s && isInt(s.d) && isInt(s.n) && (s.r === undefined || isInt(s.r)))) return null;
  return v.map((s) => ({ d: s.d, n: s.n, ...(isInt(s.r) ? { r: s.r } : {}) }));
}

const toDoc = (uid: string, t: Topic): TopicDoc => ({ uid, ...t });
const upsertAll = (uid: string, list: Topic[]) =>
  list.map((t) => ({ replaceOne: { filter: { uid, id: t.id }, replacement: toDoc(uid, t), upsert: true } }));

export async function GET(req: Request) {
  const u = await currentUser(req);
  if (!u) return bad("unauthenticated", 401);
  const list = await (await topics()).find({ uid: u._id }, { projection: { _id: 0, uid: 0 } }).toArray();
  return NextResponse.json(
    { seeded: !!u.seededAt, timeline: u.timeline ?? [], studied: u.studied ?? [], finished: u.finished ?? [], topics: list },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad("forbidden", 403);
  const u = await currentUser(req);
  if (!u) return bad("unauthenticated", 401);
  const uid = u._id;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return bad();
  const U = await users();
  const T = await topics();
  const count = () => T.countDocuments({ uid });

  switch (b.op) {
    case "seed": {
      // upsert-এ শুধু একজনই জেতে, তাই দুই ডিভাইস একসাথে খুললেও চ্যাপ্টার দুবার বসে না।
      const r = await U.updateOne({ _id: uid, seededAt: { $exists: false } }, { $set: { seededAt: Date.now() } });
      if (r.modifiedCount === 1) await T.bulkWrite(upsertAll(uid, SEED));
      break;
    }
    case "setTimeline": {
      const t = timeline(b.timeline);
      if (!t) return bad();
      await U.updateOne({ _id: uid }, { $set: { timeline: t } });
      break;
    }
    case "setFinished": {
      if (!isInt(b.n) || b.n < 1 || b.n > 1000 || !isInt(b.day)) return bad();
      const next = applyFinish({ studied: u.studied ?? [], finished: readFinished(u.finished) }, b.n, b.day, !!b.on);
      if (next.studied.length > 5000 || next.finished.length > 1000) return bad("too-many");
      await U.updateOne({ _id: uid }, { $set: next });
      break;
    }
    case "setDone": {
      if (!str(b.id, 64) || !(b.doneAt === null || Number.isFinite(b.doneAt))) return bad();
      await T.updateOne({ uid, id: b.id }, { $set: { doneAt: b.doneAt as number | null } });
      break;
    }
    case "saveTopic": {
      const t = topic(b.topic);
      if (!t) return bad();
      if ((await count()) >= MAX_TOPICS && !(await T.findOne({ uid, id: t.id }))) return bad("too-many");
      await T.replaceOne({ uid, id: t.id }, toDoc(uid, t), { upsert: true });
      break;
    }
    case "removeTopic": {
      if (!str(b.id, 64)) return bad();
      await T.deleteOne({ uid, id: b.id });
      break;
    }
    case "saveMany": {
      if (!Array.isArray(b.topics) || b.topics.length > MAX_TOPICS) return bad();
      const list = b.topics.map(topic);
      if (list.some((t) => !t)) return bad();
      if (list.length) await T.bulkWrite(upsertAll(uid, list as Topic[]));
      break;
    }
    case "restorePlan": {
      const t = timeline(b.timeline);
      const finished = readFinished(b.finished);
      if (!t || !Array.isArray(b.studied) || b.studied.length > 5000 || !b.studied.every(isInt) || finished.length > 1000) return bad();
      await U.updateOne({ _id: uid }, { $set: { timeline: t, studied: b.studied as number[], finished } });
      break;
    }
    case "reset": {
      // পাসওয়ার্ড মিললে তবেই সব মোছে।
      const key = `reset:${uid}`;
      if (tooMany(key)) return bad("auth/too-many-requests", 429);
      if (typeof b.password !== "string" || !(await checkPassword(b.password, u.password))) {
        noteFail(key);
        return bad("auth/invalid-credential", 401);
      }
      clearFails(key);
      await T.deleteMany({ uid, id: { $nin: SEED.map((t) => t.id) } });
      await T.bulkWrite(upsertAll(uid, SEED));
      await U.updateOne({ _id: uid }, { $set: { timeline: [], studied: [], finished: [] } });
      break;
    }
    default:
      return bad("unknown-op");
  }
  return NextResponse.json({ ok: true });
}
