// লগইন /api/auth দিয়ে হয়; সেশন থাকে httpOnly কুকিতে, তাই জাভাস্ক্রিপ্ট টোকেন দেখতে পায় না।

export interface User {
  uid: string;
  email: string;
  /** দেখানোর নাম; পুরনো অ্যাকাউন্টে খালি থাকতে পারে */
  name: string;
}

export class AuthError extends Error {
  constructor(public code: string) { super(code); }
}

let current: User | null | undefined;
const subs = new Set<(u: User | null) => void>();
// নাম না থাকলে (পুরনো অ্যাকাউন্ট) খালি ধরা হয়
const set = (raw: User | null) => {
  const u = raw ? { ...raw, name: typeof raw.name === "string" ? raw.name : "" } : null;
  current = u;
  for (const s of subs) s(u);
};

async function post(body: object) {
  let r: Response;
  try {
    r = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
  } catch {
    throw new AuthError("auth/network-request-failed");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new AuthError(data?.code ?? "unknown");
  return data;
}

/** লগইন বদলালে জানায়; প্রথমবার সার্ভার থেকে দেখে নেয় */
export function onAuthStateChanged(cb: (u: User | null) => void) {
  subs.add(cb);
  if (current !== undefined) cb(current);
  else
    fetch("/api/auth", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((u: User | null) => set(u));
  return () => { subs.delete(cb); };
}

export const currentUser = () => current ?? null;
export const signIn = async (email: string, password: string) => set(await post({ action: "signin", email, password }));
export const signUp = async (name: string, email: string, password: string) => set(await post({ action: "signup", name, email, password }));
export const setName = async (name: string) => set(await post({ action: "setName", name }));
export async function signOut() {
  await post({ action: "signout" }).catch(() => {});
  set(null);
}
