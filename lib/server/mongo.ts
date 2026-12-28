// শুধু সার্ভারে (app/api) ব্যবহার হয়।
import { MongoClient, type Db } from "mongodb";
import type { Timeline } from "../timeline";
import type { SubjectId } from "../types";

export interface UserDoc {
  _id: string;
  email: string;
  /** দেখানোর নাম; পুরনো অ্যাকাউন্টে না-ও থাকতে পারে */
  name?: string;
  /** scrypt হ্যাশ, "salt:hash" (hex) */
  password: string;
  seededAt?: number;
  timeline?: Timeline;
  studied?: number[];
  finished?: { n: number; d: number }[];
}
export interface SessionDoc {
  /** কুকির টোকেনের sha256; আসল টোকেন ডাটাবেসে থাকে না */
  _id: string;
  uid: string;
  expires: Date;
}
export interface TopicDoc {
  uid: string;
  id: string;
  subject: SubjectId;
  order: number;
  no: string;
  items: string[];
  section: string;
  doneAt: number | null;
}

// dev সার্ভার ফাইল বদলালে মডিউল আবার লোড হয়; সংযোগ একটাই রাখতে globalThis-এ রাখা।
const g = globalThis as unknown as { _mongo?: Promise<Db> };

export function mongo(): Promise<Db> {
  if (g._mongo) return g._mongo;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI সেট করা নেই (.env.local দেখো)");
  g._mongo = (async () => {
    const client = await new MongoClient(uri).connect();
    const db = client.db();
    await Promise.all([
      db.collection<UserDoc>("users").createIndex({ email: 1 }, { unique: true }),
      db.collection<SessionDoc>("sessions").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
      db.collection<TopicDoc>("topics").createIndex({ uid: 1, id: 1 }, { unique: true }),
    ]);
    return db;
  })().catch((e) => {
    g._mongo = undefined;
    throw e;
  });
  return g._mongo;
}

export const users = async () => (await mongo()).collection<UserDoc>("users");
export const sessions = async () => (await mongo()).collection<SessionDoc>("sessions");
export const topics = async () => (await mongo()).collection<TopicDoc>("topics");
