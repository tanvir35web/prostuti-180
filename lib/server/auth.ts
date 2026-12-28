// শুধু সার্ভারে (app/api) ব্যবহার হয়।
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { sessions, users } from "./mongo";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const COOKIE = "p100_session";
const DAYS = 60;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function checkPassword(pw: string, stored: string) {
  const [s, h] = stored.split(":");
  if (!s || !h) return false;
  const want = Buffer.from(h, "hex");
  const got = await scrypt(pw, Buffer.from(s, "hex"), want.length);
  return timingSafeEqual(want, got);
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(uid: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await (await sessions()).insertOne({ _id: sha(token), uid, expires });
  return { token, expires };
}

export async function endSession(token: string | undefined) {
  if (token) await (await sessions()).deleteOne({ _id: sha(token) });
}

const readCookie = (req: Request) =>
  req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export const tokenOf = readCookie;

/** কুকি থেকে লগইন করা ইউজার; না থাকলে null */
export async function currentUser(req: Request) {
  const token = readCookie(req);
  if (!token) return null;
  const s = await (await sessions()).findOne({ _id: sha(token), expires: { $gt: new Date() } });
  if (!s) return null;
  return (await users()).findOne({ _id: s.uid });
}

/**
 * অন্য সাইট থেকে পাঠানো অনুরোধ আটকায়: ব্রাউজার অন্য সাইটের ফর্ম থেকে application/json পাঠাতে পারে না,
 * আর Origin থাকলে তা এই সাইটেরই হতে হবে।
 */
export function sameOrigin(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return false;
  const origin = req.headers.get("origin");
  return !origin || origin === new URL(req.url).origin || origin === `${req.headers.get("x-forwarded-proto") ?? "http"}://${req.headers.get("host")}`;
}

// লগইনে বারবার ভুল পাসওয়ার্ড: ১৫ মিনিটে ১০ বার ভুল হলে কিছুক্ষণ বন্ধ। এক সার্ভার প্রসেসের জন্য যথেষ্ট।
const fails = new Map<string, { n: number; until: number }>();
export const tooMany = (key: string) => {
  const f = fails.get(key);
  return !!f && f.until > Date.now() && f.n >= 10;
};
export const noteFail = (key: string) => {
  const f = fails.get(key);
  const now = Date.now();
  fails.set(key, f && f.until > now ? { n: f.n + 1, until: f.until } : { n: 1, until: now + 15 * 60_000 });
};
export const clearFails = (key: string) => fails.delete(key);

export const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  expires,
});
