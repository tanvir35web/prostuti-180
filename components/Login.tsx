"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signIn, signUp } from "@/lib/auth";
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

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "up" && !name.trim()) return setMsg(ERR["auth/invalid-name"]);
    if (mode === "up" && pass.length < 8) return setMsg(ERR["auth/weak-password"]);
    setBusy(true);
    setMsg("");
    try {
      await (mode === "in" ? signIn(email.trim(), pass) : signUp(name.trim(), email.trim(), pass));
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      setMsg(ERR[code] ?? `কাজটা হয়নি (${code || "অজানা কারণ"})।`);
      setBusy(false);
    }
  };

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden p-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_50%_-10%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo className="size-12 rounded-xl" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">চাকরি প্রস্তুতি</h1>
            <p className="text-sm text-muted-foreground">১১-২০তম গ্রেড চাকরির প্রস্তুতির হিসাব</p>
          </div>
        </div>
        <Card>
          <CardHeader>
            <Tabs value={mode} onValueChange={(v) => { setMode(v as "in" | "up"); setMsg(""); }}>
              <TabsList className="w-full">
                <TabsTrigger value="in">লগইন</TabsTrigger>
                <TabsTrigger value="up">নতুন অ্যাকাউন্ট</TabsTrigger>
              </TabsList>
            </Tabs>
            <CardTitle className="pt-3">{mode === "in" ? "আবার স্বাগতম" : "অ্যাকাউন্ট খোলো"}</CardTitle>
            <CardDescription>{mode === "in" ? "ইমেইল আর পাসওয়ার্ড দিয়ে ঢোকো।" : "পাসওয়ার্ড অন্তত ৮ অক্ষরের দাও।"}</CardDescription>
          </CardHeader>
          <form onSubmit={submit}>
            <CardContent className="space-y-4">
              {mode === "up" && (
                <div className="space-y-2">
                  <Label htmlFor="name">তোমার নাম</Label>
                  <Input id="name" autoComplete="name" required maxLength={60} placeholder="যেমন: রাহিম আহমেদ" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">ইমেইল</Label>
                <Input id="email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pass">পাসওয়ার্ড</Label>
                <Input id="pass" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required value={pass} onChange={(e) => setPass(e.target.value)} />
              </div>
              {msg && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}
            </CardContent>
            <CardFooter className="flex-col gap-3 pt-6">
              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                {mode === "in" ? "লগইন করো" : "অ্যাকাউন্ট খোলো"}
              </Button>
              {mode === "in" && (
                <Button type="button" variant="link" size="sm" className="text-muted-foreground"
                  onClick={() => setMsg("ইমেইল পাঠানোর ব্যবস্থা নেই। পাসওয়ার্ড ভুলে গেলে নতুন অ্যাকাউন্ট খোলো, তারপর সেটিংস থেকে ব্যাকআপ ফেরাও।")}>
                  পাসওয়ার্ড ভুলে গেছি
                </Button>
              )}
            </CardFooter>
          </form>
        </Card>
      </div>
    </main>
  );
}
