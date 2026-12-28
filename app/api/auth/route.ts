import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { checkPassword, clearFails, COOKIE, cookieOptions, createSession, currentUser, endSession, hashPassword, noteFail, sameOrigin, tokenOf, tooMany } from "@/lib/server/auth";
import { users } from "@/lib/server/mongo";

export const dynamic = "force-dynamic";

const err = (code: string, status = 400) => NextResponse.json({ code }, { status });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** নাম: সামনে-পেছনের ফাঁকা বাদ, মাঝের একাধিক ফাঁকা এক করে; ১-৬০ অক্ষর, কোনো কন্ট্রোল অক্ষর নয় */
const cleanName = (v: unknown) => {
  if (typeof v !== "string") return "";
  const n = v.replace(/\s+/g, " ").trim();
  return n.length <= 60 && !/[\u0000-\u001f\u007f]/.test(n) ? n : "";
};
const pub = (u: { _id: string; email: string; name?: string }) => ({ uid: u._id, email: u.email, name: u.name ?? "" });

/** লগইন করা থাকলে { uid, email, name }, না থাকলে null */
export async function GET(req: Request) {
  const u = await currentUser(req);
  return NextResponse.json(u ? pub(u) : null, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err("auth/forbidden", 403);
  const body = (await req.json().catch(() => null)) as { action?: string; email?: unknown; password?: unknown; name?: unknown } | null;
  const action = body?.action;

  if (action === "signout") {
    await endSession(tokenOf(req));
    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE, "", cookieOptions(new Date(0)));
    return res;
  }

  if (action === "setName") {
    const u = await currentUser(req);
    if (!u) return err("auth/unauthenticated", 401);
    const name = cleanName(body?.name);
    if (!name) return err("auth/invalid-name");
    await (await users()).updateOne({ _id: u._id }, { $set: { name } });
    return NextResponse.json(pub({ ...u, name }));
  }

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!EMAIL.test(email) || email.length > 200) return err("auth/invalid-email");
  if (!password || password.length > 200) return err("auth/invalid-credential");
  const col = await users();

  let uid: string;
  let name = "";
  if (action === "signup") {
    if (process.env.ALLOW_SIGNUP === "false") return err("auth/admin-restricted-operation", 403);
    name = cleanName(body?.name);
    if (!name) return err("auth/invalid-name");
    if (password.length < 8) return err("auth/weak-password");
    uid = randomBytes(14).toString("base64url");
    try {
      await col.insertOne({ _id: uid, email, name, password: await hashPassword(password) });
    } catch (e) {
      if ((e as { code?: number }).code === 11000) return err("auth/email-already-in-use", 409);
      throw e;
    }
  } else if (action === "signin") {
    if (tooMany(email)) return err("auth/too-many-requests", 429);
    const u = await col.findOne({ email });
    if (!u || !(await checkPassword(password, u.password))) {
      noteFail(email);
      return err("auth/invalid-credential", 401);
    }
    clearFails(email);
    uid = u._id;
    name = u.name ?? "";
  } else {
    return err("auth/unknown-action");
  }

  const { token, expires } = await createSession(uid);
  const res = NextResponse.json({ uid, email, name });
  res.cookies.set(COOKIE, token, cookieOptions(expires));
  return res;
}
