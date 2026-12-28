"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Download, Loader2, LogOut, Monitor, Moon, RotateCcw, Sun, Upload } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setName, signOut } from "@/lib/auth";
import { parseBackup, toBackup, type Backup, type PlanState, type Sync } from "@/lib/db";
import { bn, dayOf, ymd } from "@/lib/stats";
import type { Topic } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageHeader, SyncBadge } from "./common";
import ResetDialog from "./ResetDialog";

const THEMES = [
  { id: "light", label: "লাইট", icon: Sun },
  { id: "dark", label: "ডার্ক", icon: Moon },
  { id: "system", label: "সিস্টেম", icon: Monitor },
];
const noop = () => () => {};

function ThemePicker() {
  const { theme, setTheme } = useTheme();
  // সার্ভারে থিম জানা যায় না, তাই ব্রাউজারে খোলার পরই বাছাই দেখায়।
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return (
    <div role="radiogroup" aria-label="থিম" className="grid grid-cols-3 gap-2">
      {THEMES.map((t) => {
        const on = mounted && theme === t.id;
        return (
          <button key={t.id} role="radio" aria-checked={on} onClick={() => setTheme(t.id)}
            className={cn("flex flex-col items-center gap-2 rounded-lg border px-3 py-3 text-sm transition-colors hover:bg-muted max-md:rounded-xl max-md:py-4 active:scale-[0.98]",
              on && "border-primary bg-primary/5 text-primary ring-1 ring-primary")}>
            <t.icon className="size-4" />{t.label}
          </button>
        );
      })}
    </div>
  );
}

/** নাম বসানো বা বদলানো */
function NameForm({ name }: { name: string }) {
  const [v, setV] = useState(name ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const clean = v.replace(/\s+/g, " ").trim();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean || clean.length > 60) return setMsg("নাম ১ থেকে ৬০ অক্ষরের মধ্যে লেখো।");
    setBusy(true);
    setMsg("");
    try {
      await setName(clean);
    } catch {
      setMsg("নাম সেভ হয়নি। আবার চেষ্টা করো।");
    }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor="acc-name">তোমার নাম</Label>
      <div className="flex gap-2">
        <Input id="acc-name" autoComplete="name" maxLength={60} placeholder="যেমন: রাহিম আহমেদ" value={v} onChange={(e) => setV(e.target.value)} />
        <Button type="submit" disabled={busy || !clean || clean === name}>{busy && <Loader2 className="animate-spin" />}সেভ করো</Button>
      </div>
      {!name && !msg && <p className="text-xs text-muted-foreground">অ্যাপে তোমাকে এই নামে দেখানো হবে।</p>}
      {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
    </form>
  );
}

export default function Settings({ name, email, topics, plan, sync, restore, onReset }: { name: string; email: string; topics: Topic[]; plan: PlanState; sync: Sync; restore: (b: Backup) => void; onReset: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [msg, setMsg] = useState("");
  const [resetting, setResetting] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const download = () => {
    const { y, m, d } = ymd(dayOf(Date.now()));
    const url = URL.createObjectURL(new Blob([toBackup({ topics, ...plan })], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `chakri-prostuti-${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const choose = async (f?: File) => {
    setMsg("");
    setPending(null);
    if (!f) return;
    try { setPending(parseBackup(await f.text())); } catch (e) { setMsg((e as Error).message); }
    file.current!.value = "";
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="সেটিংস" />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>চেহারা</CardTitle>
            <CardDescription>অ্যাপের রং লাইট, ডার্ক, নাকি ডিভাইসের মতো হবে।</CardDescription>
          </CardHeader>
          <CardContent><ThemePicker /></CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>ব্যাকআপ</CardTitle>
            <CardDescription>সব চ্যাপ্টার, টিক আর রুটিনের হিসাব একটা ফাইলে নামাও। মাঝে মাঝে নামিয়ে রাখা ভালো।</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={download}><Download />ব্যাকআপ নামাও</Button>
              <Button variant="outline" onClick={() => file.current!.click()}><Upload />ব্যাকআপ ফেরাও</Button>
              <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => choose(e.target.files?.[0])} />
            </div>
            {msg && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}
            {pending && (
              <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
                <p className="text-sm">ফাইলে {bn(pending.topics.filter((t) => t.doneAt !== null).length)} / {bn(pending.topics.length)} চ্যাপ্টার শেষ। এখনকার হিসাব বদলে এটা বসবে।</p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => { restore(pending); setPending(null); }}>হ্যাঁ, ফেরাও</Button>
                  <Button size="sm" variant="ghost" onClick={() => setPending(null)}>বাদ দাও</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>অ্যাকাউন্ট</CardTitle>
            <CardDescription>তোমার নাম আর লগইনের তথ্য।</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <NameForm name={name} />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">লগইন ইমেইল</p>
                <p className="truncate text-sm font-medium">{email}</p>
                <SyncBadge sync={sync} />
              </div>
              <Button variant="outline" onClick={() => { if (sync === "synced" || leaving) void signOut(); else setLeaving(true); }}>
                <LogOut />{leaving ? "তবু লগআউট করো" : "লগআউট"}
              </Button>
            </div>
            {leaving && sync !== "synced" && <p role="alert" className="text-sm text-destructive">সিঙ্ক শেষ হয়নি। এখন লগআউট করলে কিছু হিসাব হারাতে পারে।</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>ইনস্টল</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm text-muted-foreground">
            <p><span className="font-medium text-foreground">আইফোন, আইপ্যাড:</span> Safari-তে শেয়ার, তারপর Add to Home Screen</p>
            <p><span className="font-medium text-foreground">কম্পিউটার:</span> Chrome বা Edge-এর ঠিকানার বারে ইনস্টল আইকন</p>
          </CardContent>
        </Card>

        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-destructive">সব রিসেট</CardTitle>
            <CardDescription>সব টিক, তারিখ, এডিট আর রুটিনের হিসাব মুছে প্রথম দিনের অবস্থায় ফিরবে। এটা আর ফেরানো যায় না।</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setResetting(true)}><RotateCcw />সব রিসেট করো</Button>
          </CardContent>
        </Card>
      </div>
      {resetting && <ResetDialog close={() => setResetting(false)} backup={download} done={onReset} />}
    </div>
  );
}
