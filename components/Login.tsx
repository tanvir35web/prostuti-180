"use client";

import { useState } from "react";
import { AlertCircle, Check, Eye, EyeOff, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signIn, signUp } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Logo } from "./common";

const ERR: Record<string, string> = {
  "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড মেলেনি।",
  "auth/user-not-found": "ইমেইল বা পাসওয়ার্ড মেলেনি।",
  "auth/wrong-password": "ইমেইল বা পাসওয়ার্ড মেলেনি।",
  "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আছে। লগইন করো।",
  "auth/invalid-email": "ইমেইল ঠিকমতো লেখা হয়নি।",
  "auth/weak-password": "পাসওয়ার্ড অন্তত ৮ অক্ষরের দাও।",
  "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করো।",
  "auth/network-request-failed": "সার্ভারের সাথে সংযোগ পাওয়া যাচ্ছে না।",
  "auth/admin-restricted-operation": "নতুন অ্যাকাউন্ট খোলা বন্ধ আছে।",
  "auth/invalid-name": "তোমার নাম লেখো (৬০ অক্ষরের মধ্যে)।",
};

const FORGOT = "ইমেইল পাঠানোর ব্যবস্থা নেই। পাসওয়ার্ড ভুলে গেলে নতুন অ্যাকাউন্ট খোলো, তারপর সেটিংস থেকে ব্যাকআপ ফেরাও।";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Msg = { kind: "error" | "info"; text: string } | null;

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const up = mode === "up";
  const error = (text: string) => setMsg({ kind: "error", text });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (up && !name.trim()) return error(ERR["auth/invalid-name"]);
    if (!EMAIL.test(email.trim())) return error(ERR["auth/invalid-email"]);
    if (!pass) return error("পাসওয়ার্ড লেখো।");
    if (up && pass.length < 8) return error(ERR["auth/weak-password"]);
    setBusy(true);
    setMsg(null);
    try {
      await (up ? signUp(name.trim(), email.trim(), pass) : signIn(email.trim(), pass));
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      error(ERR[code] ?? `কাজটা হয়নি (${code || "অজানা কারণ"})।`);
      setBusy(false);
    }
  };

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_50%_-10%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
      <div className="w-full max-w-[400px] space-y-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Logo className="size-14 rounded-2xl shadow-lg shadow-primary/25" />
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">চাকরি প্রস্তুতি</h1>
            <p className="text-sm text-muted-foreground">১১-২০তম গ্রেড চাকরির প্রস্তুতির হিসাব</p>
          </div>
        </div>

        <Card className="gap-0 p-6 shadow-xl shadow-black/5 sm:p-8 dark:shadow-black/30">
          <Tabs value={mode} onValueChange={(v) => { setMode(v as "in" | "up"); setMsg(null); }}>
            <TabsList className="w-full group-data-horizontal/tabs:h-10">
              <TabsTrigger value="in">লগইন</TabsTrigger>
              <TabsTrigger value="up">নতুন অ্যাকাউন্ট</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="mt-6 space-y-1">
            <h2 className="text-lg font-semibold tracking-tight">{up ? "অ্যাকাউন্ট খোলো" : "আবার স্বাগতম"}</h2>
            <p className="text-sm text-muted-foreground">{up ? "নাম, ইমেইল আর পাসওয়ার্ড দাও।" : "ইমেইল আর পাসওয়ার্ড দিয়ে ঢোকো।"}</p>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
            {up && (
              <div className="space-y-2">
                <Label htmlFor="name">তোমার নাম</Label>
                <Input id="name" className="h-11 px-3" autoComplete="name" required maxLength={60} placeholder="যেমন: রাহিম আহমেদ" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">ইমেইল</Label>
              <Input id="email" className="h-11 px-3" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="pass">পাসওয়ার্ড</Label>
                {!up && (
                  <button type="button" className="text-xs font-medium text-primary underline-offset-4 hover:underline max-md:-my-2 max-md:py-2 max-md:text-sm" onClick={() => setMsg({ kind: "info", text: FORGOT })}>
                    ভুলে গেছি?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="pass"
                  className="h-11 pr-11 pl-3"
                  type={show ? "text" : "password"}
                  autoComplete={up ? "new-password" : "current-password"}
                  aria-describedby={up ? "pass-hint" : undefined}
                  required
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "পাসওয়ার্ড লুকাও" : "পাসওয়ার্ড দেখাও"}
                  aria-pressed={show}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {up && (
                <p id="pass-hint" className={cn("flex items-center gap-1.5 text-xs transition-colors", pass.length >= 8 ? "text-success" : "text-muted-foreground")}>
                  <Check className={cn("size-3.5", pass.length >= 8 ? "opacity-100" : "opacity-40")} />
                  অন্তত ৮ অক্ষর
                </p>
              )}
            </div>

            {msg && (
              <div
                role={msg.kind === "error" ? "alert" : "status"}
                className={cn(
                  "flex gap-2 rounded-lg px-3 py-2.5 text-sm",
                  msg.kind === "error" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
                )}
              >
                {msg.kind === "error" ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0" />}
                <span>{msg.text}</span>
              </div>
            )}

            <Button type="submit" className="h-11 w-full text-base" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {up ? "অ্যাকাউন্ট খোলো" : "লগইন করো"}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
