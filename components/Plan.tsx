"use client";

import { useState } from "react";
import { Backpack, BookOpen, Calculator, CalendarClock, CalendarDays, CalendarOff, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Clock, Coffee, Ellipsis, FileSearch, Flag, Globe, Keyboard, Languages, ListChecks, MessagesSquare, Monitor, Newspaper, NotebookPen, PenLine, Play, RotateCcw, Sparkles, Target, Trophy, Undo2, type LucideIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PlanState } from "@/lib/db";
import { DAYS, PLAN, WEEKS, dueBefore, fmtMin, phaseOf, type Block, type PlanDay } from "@/lib/routine";
import { SEED } from "@/lib/seed";
import { bn, dayFrom, fmtDay, fmtShort, ymd } from "@/lib/stats";
import { dateOf, statusOf, type Status } from "@/lib/timeline";
import { SUBJECTS, fullName, type SubjectId, type Topic } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Actions } from "./App";
import { Bubble, Fold, PageHeader, SUBJECT_STYLE, SubjectDot } from "./common";
import Row, { shortNo } from "./Row";

const seedById = new Map(SEED.map((t) => [t.id, t]));
const nameOf = (id: string) => SUBJECTS.find((s) => s.id === id)!.name;

export interface PlanActions {
  start: (day: number) => void;
  jump: (n: number) => void;
  pause: (doneToday: boolean) => void;
  resume: () => void;
  /** রুটিনের n-তম দিনের পড়া শেষ / শেষ নয় */
  study: (n: number, on: boolean) => void;
}
export interface PlanProps {
  topics: Topic[];
  /** null হলে এখনো আনা হচ্ছে */
  state: PlanState | null;
  today: number;
  plan: PlanActions;
  act: Actions;
}

/** অ্যাপে এডিট করা নামই দেখায়; চ্যাপ্টার মুছে ফেললে বইয়ের নাম */
const lookup = (topics: Topic[]) => {
  const live = new Map(topics.map((t) => [t.id, t]));
  return (id: string) => live.get(id) ?? seedById.get(id)!;
};
type Find = ReturnType<typeof lookup>;

/** নিচে খোলা-বন্ধ করা যায় এমন অংশ */
function Panel({ title, children, open, className }: { title: React.ReactNode; children: React.ReactNode; open?: boolean; className?: string }) {
  return (
    <Fold defaultOpen={open} title={title} className={cn("rounded-lg border bg-muted/30", className)}
      triggerClassName="rounded-lg px-3 py-2 text-sm font-medium" contentClassName="space-y-1.5 border-t px-3 py-2.5 text-sm">
      {children}
    </Fold>
  );
}

/** আজ যতটুকু পড়ার কথা: "লেকচার-১: ধ্বনি ও বর্ণ"। এক টপিকের লেকচারে টপিকের নামের নিচে আজকের অংশ। */
function Lectures({ b, find }: { b: Block; find: Find }) {
  const list = (b.r ?? []).map(find);
  const part = b.d;
  if (part && list.length === 1 && list[0].items.length > 1) return <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{list[0].no}:</span> {part}</p>;
  const names = list.map((t) => <p key={t.id} className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{t.no}:</span> {t.items.join("; ")}</p>);
  return (
    <>
      {list.length > 6 ? <Panel title="সব টপিক">{names}</Panel> : names}
      {part && <p className="text-sm text-muted-foreground">{part}</p>}
    </>
  );
}
const total = (d: PlanDay) => fmtMin(d.blocks.reduce((a, b) => a + b.m, 0));

function DayPlan({ day, topics, act, live }: { day: PlanDay; topics: Topic[]; act: Actions; live?: boolean }) {
  const find = lookup(topics);
  if (day.kind === "off") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
        <Coffee className="size-5" /> বিশ্রামের দিন। আজ কোনো নতুন পড়া নেই।
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {day.exam && <Exam exam={day.exam} find={find} />}
      <ul className="divide-y rounded-xl border">{day.blocks.map((b, i) => <PlanRow key={i} b={b} find={find} topics={topics} act={act} live={live} />)}</ul>
    </div>
  );
}

const SUBJECT_ICON: Record<SubjectId, LucideIcon> = { bangla: BookOpen, english: Languages, math: Calculator, gk: Globe };
/** বিষয় ছাড়া কাজের আইকন, নামের শব্দ দেখে */
const TASK_ICON: [string[], LucideIcon][] = [
  [["টাইপিং"], Keyboard],
  [["পরীক্ষা", "মডেল টেস্ট"], ClipboardCheck],
  [["রিভিশন"], RotateCcw],
  [["ভুল"], NotebookPen],
  [["খাতা দেখা"], FileSearch],
  [["লিখিত"], PenLine],
  [["ভাইভা"], MessagesSquare],
  [["সাম্প্রতিক", "শব্দ"], Newspaper],
  [["কম্পিউটার", "ব্যবহারিক"], Monitor],
  [["দুর্বল", "ঘাটতি"], Target],
  [["গোছানো"], Backpack],
];
const taskIcon = (t = "") => TASK_ICON.find(([keys]) => keys.some((k) => t.includes(k)))?.[1] ?? ListChecks;

/** আজকের সময় কোন কাজে কতটা, রঙিন ভাগে */
function TimeBar({ day }: { day: PlanDay }) {
  return (
    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
      {day.blocks.map((b, i) => (
        <span key={i} title={`${b.s ? nameOf(b.s) : b.t}: ${fmtMin(b.m)}`} style={{ flexGrow: b.m }}
          className={cn("h-full first:rounded-l-full last:rounded-r-full", b.s ? SUBJECT_STYLE[b.s].dot : "bg-muted-foreground/25")} />
      ))}
    </div>
  );
}

function PlanRow({ b, find, topics, act, live }: { b: Block; find: Find; topics: Topic[]; act: Actions; live?: boolean }) {
  // শেষ দিনের লেকচারে সরাসরি টিক দেওয়া যায়, যদি চ্যাপ্টারটা এখনো থাকে।
  const tick = live && b.last ? topics.find((t) => t.id === b.r![0]) : undefined;
  const Icon = b.s ? SUBJECT_ICON[b.s] : taskIcon(b.t);
  return (
    <li className="flex gap-3.5 p-4">
      <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg",
        b.s ? cn(SUBJECT_STYLE[b.s].soft, SUBJECT_STYLE[b.s].text) : "bg-muted text-muted-foreground")}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-semibold leading-snug">{b.s ? nameOf(b.s) : b.t}</h3>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums"><Clock className="size-3" />{fmtMin(b.m)}</span>
        </div>
        <Lectures b={b} find={find} />
        {b.g?.map((g) => (
          <Panel key={g.t} title={g.t} className="mt-2">
            {PLAN[g.n - 1].blocks.filter((x) => x.s).map((x, i) => (
              <div key={i} className="space-y-0.5">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><SubjectDot id={x.s!} />{nameOf(x.s!)}</h4>
                <Lectures b={x} find={find} />
              </div>
            ))}
          </Panel>
        ))}
        {tick && (
          <button role="checkbox" aria-checked={tick.doneAt !== null} aria-label={`${fullName(tick)} শেষ`} onClick={() => act.toggle(tick)}
            className={cn("mt-2 inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm transition-colors hover:bg-muted",
              tick.doneAt !== null && "border-primary/40 bg-primary/5 text-primary")}>
            <Bubble on={tick.doneAt !== null} label={shortNo(tick, 0)} size="sm" />
            পুরো লেকচার শেষ
          </button>
        )}
      </div>
    </li>
  );
}

function Exam({ exam, find }: { exam: NonNullable<PlanDay["exam"]>; find: Find }) {
  const all = exam.r === "all";
  const ids = exam.r === "all" ? SEED.map((t) => t.id) : exam.r;
  return (
    <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
      <p className="flex items-center gap-2 font-medium"><Flag className="size-4 text-amber-500" />{exam.note}</p>
      <div className="space-y-2">
        {SUBJECTS.map((s) => {
          const list = ids.map(find).filter((t) => t.subject === s.id);
          if (!list.length) return null;
          return (
            <Panel key={s.id} open={!all} className="bg-background"
              title={<span className="flex items-center gap-2"><SubjectDot id={s.id} />{s.name}<span className="font-normal text-muted-foreground">{bn(list.length)}টি লেকচার</span></span>}>
              <ul className="space-y-1">{list.map((t) => <li key={t.id} className="text-muted-foreground"><span className="font-medium text-foreground">{t.no}:</span> {t.items.join("; ")}</li>)}</ul>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

/** "আজ" পেজের মূল অংশ */
export function TodayPlan(p: PlanProps) {
  const { state, today, topics, act, plan } = p;
  const [asking, setAsking] = useState(false);
  if (!state) return <Card className="h-64 animate-pulse" aria-busy="true" />;
  const st = statusOf(state.timeline, today);

  if (st.kind === "none") return <Start {...p} />;
  if (st.kind === "soon") {
    return (
      <Hero icon={CalendarClock} title={`শুরু ${fmtDay(st.start)}`} text={`আর ${bn(st.start - today)} দিন বাকি। ততদিনে রুটিনটা দেখে রাখো।`}>
        <Button asChild variant="outline"><a href="#routine">রুটিন দেখো</a></Button>
      </Hero>
    );
  }
  if (st.kind === "over") return <Hero icon={Trophy} title="১৮০ দিন শেষ" text="পুরো রুটিন শেষ করেছো। অগ্রগতি পেজে পুরো হিসাব দেখো।" />;
  if (st.kind === "paused") {
    return (
      <Hero icon={CalendarOff} title="রুটিন এখন বিরতিতে আছে" text={`ফিরে এলে দিন ${bn(st.resume)} থেকে আবার শুরু হবে। বিরতির দিনগুলো গ্যাপ হিসেবে ধরা হবে না।`}>
        <Button size="lg" onClick={plan.resume}><Play />বিরতি শেষ, আবার পড়া শুরু করো</Button>
      </Hero>
    );
  }

  const day = PLAN[st.n - 1];
  // রুটিনের এই দিনটাই শেষ হয়েছে কিনা দেখে; শুধু আজকের তারিখ দেখলে পরের দিনে গেলেও "শেষ" দেখাত।
  const done = (state.finished ?? []).some((f) => f.n === st.n);
  const late = dueBefore(st.n).map((id) => topics.find((t) => t.id === id)).filter((t): t is Topic => !!t && t.doneAt === null);
  return (
    <Card>
      <CardHeader className="flex flex-col items-stretch gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="font-semibold text-primary tabular-nums">দিন {bn(st.n)}</span>
              <span className="text-muted-foreground tabular-nums">/ {bn(DAYS)}</span>
              <span aria-hidden="true" className="text-muted-foreground/50">•</span>
              <span className="text-muted-foreground">{phaseOf(st.n)}</span>
            </p>
            <CardTitle className="text-2xl tracking-tight">{day.kind === "exam" ? day.title : day.kind === "off" ? "আজ ছুটি" : "আজকের পড়া"}</CardTitle>
          </div>
          {/* বিরতি কালেভদ্রে লাগে, তাই সামনে না রেখে ছোট মেনুতে */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="আরও অপশন" className="-mt-1 -mr-1 text-muted-foreground"><Ellipsis /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem asChild><a href="#routine"><CalendarDays />পুরো রুটিন দেখো</a></DropdownMenuItem>
              <DropdownMenuSeparator />
              {st.pauseNext
                ? <DropdownMenuItem onSelect={plan.resume}><Undo2 />কালকের বিরতি বাতিল করো</DropdownMenuItem>
                : (
                  <DropdownMenuItem onSelect={() => setAsking(true)} className="items-start">
                    <CalendarOff className="mt-0.5" />
                    <span className="flex flex-col">
                      রুটিনে বিরতি দাও
                      <span className="text-xs text-muted-foreground">জরুরি কাজ বা অসুস্থতায় কিছুদিন পড়া বন্ধ রাখতে</span>
                    </span>
                  </DropdownMenuItem>
                )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {day.kind !== "off" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-muted-foreground"><Clock className="size-3.5" />আজ মোট সময়</span>
              <span className="font-medium tabular-nums">{total(day)}</span>
            </div>
            <TimeBar day={day} />
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <DayPlan day={day} topics={topics} act={act} live />
        {day.kind !== "off" && (
          <Button size="lg" variant={done ? "outline" : "default"} aria-pressed={done} onClick={() => plan.study(st.n, !done)}
            className={cn("h-11 w-full text-base", done && "border-success/40 bg-success/10 text-success hover:bg-success/15 hover:text-success")}>
            {done ? <><Check />আজকের পড়া শেষ</> : <><Sparkles />আজকের পড়া শেষ করেছি</>}
          </Button>
        )}
        {late.length > 0 && (
          <Fold className="overflow-hidden rounded-xl border border-destructive/25 bg-destructive/5"
            triggerClassName="rounded-xl px-4 py-3 text-sm font-medium text-destructive [&_.fold-chevron]:text-destructive"
            title={<span className="flex items-center gap-2"><CircleAlert className="size-4" />আগের {bn(late.length)}টি লেকচার বাকি</span>}>
            <ul className="divide-y border-t border-destructive/15 bg-background">{late.map((t) => <Row key={t.id} t={t} label={shortNo(t, 0)} tag={nameOf(t.subject)} act={act} />)}</ul>
          </Fold>
        )}
        {st.pauseNext && (
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <CalendarOff className="size-4" />কাল থেকে রুটিনে বিরতি শুরু হবে।
            <Button variant="link" size="sm" className="h-auto p-0" onClick={plan.resume}>বাতিল করো</Button>
          </p>
        )}
      </CardContent>
      <PauseDialog open={asking} n={st.n} doneToday={done || day.kind === "off"} close={() => setAsking(false)} pick={(d) => { setAsking(false); plan.pause(d); }} />
    </Card>
  );
}

function Hero({ icon: Icon, title, text, children }: { icon: React.ComponentType<{ className?: string }>; title: string; text: string; children?: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 py-4">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

/** doneToday = আজকের পড়া শেষ বা আজ ছুটি; তখন বিরতি কাল থেকে, জিজ্ঞেস করার দরকার নেই */
function PauseDialog({ open, n, doneToday, close, pick }: { open: boolean; n: number; doneToday: boolean; close: () => void; pick: (done: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary"><CalendarOff className="size-5" /></span>
          <DialogTitle>রুটিনে বিরতি দেবে?</DialogTitle>
          <DialogDescription>
            বিরতির দিনগুলো গ্যাপ হিসেবে ধরা হবে না। ফিরে এসে "আবার পড়া শুরু করো" চাপলে রুটিন যেখানে থেমেছিল সেখান থেকে চলবে।
          </DialogDescription>
        </DialogHeader>
        {doneToday ? (
          <div className="flex flex-col gap-2">
            <Button onClick={() => pick(true)}>কাল থেকে বিরতি দাও</Button>
            <Button variant="ghost" onClick={close}>বাদ দাও</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">আজকের পড়া কি শেষ করেছো?</p>
            <Button onClick={() => pick(true)}>হ্যাঁ, কাল থেকে বিরতি দাও</Button>
            <Button variant="outline" onClick={() => pick(false)}>না, আজ থেকেই বিরতি (ফিরে দিন {bn(n)} পড়বো)</Button>
            <Button variant="ghost" onClick={close}>বাদ দাও</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const iso = (day: number) => { const { y, m, d } = ymd(day); return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };

/** রুটিনের চারটি ধাপ: শুরুর দিন, শেষের দিন, রঙ */
const PHASES = [
  { from: 1, to: 112, name: "নতুন পড়া", note: "চার বিষয়ের সব চ্যাপ্টার, মাঝে মাঝে রিভিশন", bar: "bg-primary" },
  { from: 113, to: 140, name: "দ্বিতীয় রিভিশন ও লিখিত", note: "পুরো সিলেবাস আবার, লিখিত অনুশীলন ও সাপ্তাহিক পরীক্ষা", bar: "bg-sky-500" },
  { from: 141, to: 175, name: "মডেল টেস্ট ও ভাইভা", note: "মডেল টেস্ট, পূর্ণ পরীক্ষা ও ভাইভা অনুশীলন", bar: "bg-amber-500" },
  { from: 176, to: DAYS, name: "শেষ প্রস্তুতি", note: "সূত্র, ভুলের খাতা আর সাম্প্রতিক ঝালিয়ে নেওয়া", bar: "bg-emerald-500" },
];

function Start({ today, plan }: PlanProps) {
  const [v, setV] = useState(iso(today));
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(v);
  const start = valid ? (() => { const [y, m, d] = v.split("-").map(Number); return dayFrom(y, m - 1, d); })() : null;
  const quick = [{ label: "আজ", day: today }, { label: "কাল", day: today + 1 }];
  return (
    <Card className="relative flex flex-col overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-primary/10 to-transparent" />
      <CardHeader className="relative">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/30"><CalendarClock className="size-5" /></span>
          <div className="space-y-1.5">
            <CardTitle className="text-xl">{bn(DAYS)} দিনের রুটিন শুরু করো</CardTitle>
            <CardDescription>প্রতিদিন কোন টপিক কতক্ষণ পড়বে, কবে রিভিশন আর কবে পরীক্ষা, সব ঠিক করা আছে। তোমাকে শুধু প্রথম দিনটা বেছে নিতে হবে।</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="relative flex flex-1 flex-col gap-6">
        <section className="space-y-3">
          <h3 className="text-sm font-medium">রুটিনের ধাপ</h3>
          <div className="flex h-2 gap-1 overflow-hidden rounded-full" aria-hidden="true">
            {PHASES.map((ph) => <span key={ph.name} className={cn("h-full rounded-full", ph.bar)} style={{ flexGrow: ph.to - ph.from + 1 }} />)}
          </div>
          <ol className="grid gap-2 sm:grid-cols-2">
            {PHASES.map((ph, i) => (
              <li key={ph.name} className="flex gap-3 rounded-lg border bg-muted/30 p-3">
                <span className={cn("mt-1 size-2.5 shrink-0 rounded-full", ph.bar)} />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium">{bn(i + 1)}. {ph.name}</p>
                  <p className="text-xs text-muted-foreground">দিন {bn(ph.from)}–{bn(ph.to)} · {bn(ph.to - ph.from + 1)} দিন</p>
                  <p className="text-xs text-muted-foreground">{ph.note}</p>
                  {start != null && <p className="text-xs tabular-nums text-foreground/80">{fmtShort(start + ph.from - 1)} – {fmtShort(start + ph.to - 1)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <form className="mt-auto space-y-3 rounded-xl border bg-muted/40 p-4" onSubmit={(e) => { e.preventDefault(); if (start != null) plan.start(start); }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="start">কোন দিন থেকে শুরু করবে?</Label>
            <div className="flex gap-1.5">
              {quick.map((q) => (
                <Button key={q.label} type="button" size="sm" variant={start === q.day ? "secondary" : "ghost"} onClick={() => setV(iso(q.day))}>{q.label}</Button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input id="start" type="date" value={v} required onChange={(e) => setV(e.target.value)} className="sm:flex-1" />
            <Button type="submit" disabled={start == null} className="sm:w-auto"><Play />রুটিন শুরু করো</Button>
          </div>
          {start != null && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Flag className="size-3.5" />শুরু <span className="font-medium text-foreground">{fmtDay(start)}</span>
              <span aria-hidden="true">→</span>শেষ <span className="font-medium text-foreground">{fmtDay(start + DAYS - 1)}</span>
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

const KIND = { study: "পড়া", exam: "পরীক্ষা", off: "ছুটি" };
const KIND_STYLE = {
  study: "bg-primary/10 text-primary",
  exam: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  off: "bg-muted text-muted-foreground",
};

export default function Routine(p: PlanProps) {
  const { state, today, topics, act, plan } = p;
  const t = state?.timeline ?? [];
  const st = statusOf(t, today);
  const now = st.kind === "on" ? st.n : 0;
  const near = st.kind === "paused" ? st.resume : now;
  const [picked, setWeek] = useState<number | null>(null);
  const [jumping, setJumping] = useState<number | null>(null);
  const week = picked ?? Math.max(1, Math.ceil(near / 7));
  const days = PLAN.slice((week - 1) * 7, week * 7);
  const move = (w: number) => setWeek(Math.min(WEEKS, Math.max(1, w)));
  const finished = new Set((state?.finished ?? []).map((f) => f.n));
  return (
    <div>
      <PageHeader title="রুটিন" description={`${bn(DAYS)} দিন, ${bn(WEEKS)} সপ্তাহ। যেকোনো দিনে চাপ দিলে সেদিনের পড়া দেখাবে।`} />
      <div className="mb-5 flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="আগের সপ্তাহ" disabled={week === 1} onClick={() => move(week - 1)}><ChevronLeft /></Button>
        <Select value={String(week)} onValueChange={(v) => move(+v)}>
          <SelectTrigger aria-label="সপ্তাহ" className="flex-1 sm:max-w-sm"><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-80">
            {Array.from({ length: WEEKS }, (_, i) => <SelectItem key={i} value={String(i + 1)}>সপ্তাহ {bn(i + 1)}: {phaseOf(i * 7 + 1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" aria-label="পরের সপ্তাহ" disabled={week === WEEKS} onClick={() => move(week + 1)}><ChevronRight /></Button>
      </div>
      <div className="space-y-3" key={week}>
        {days.map((d) => {
          const date = dateOf(t, d.n);
          const isToday = d.n === now;
          return (
            <Fold key={d.n} defaultOpen={isToday} chevron={false} className={cn("rounded-xl border bg-card shadow-xs transition-shadow hover:shadow-sm", isToday && "ring-2 ring-primary/40")}
              triggerClassName="justify-start gap-3 rounded-xl px-4 py-3.5"
              contentClassName="space-y-3 border-t px-4 py-4"
              title={<>
                <span className={cn("flex size-10 shrink-0 flex-col items-center justify-center rounded-lg text-sm font-semibold tabular-nums", isToday ? "bg-primary text-primary-foreground" : "bg-muted")}>
                  {bn(d.n)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.kind === "exam" ? d.title : `দিন ${bn(d.n)}`}</span>
                  <span className="block text-xs text-muted-foreground">{isToday ? "আজ" : date !== null ? fmtShort(date) : "তারিখ ঠিক হয়নি"}{d.kind !== "off" && ` · ${total(d)}`}</span>
                </span>
                {finished.has(d.n) && <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success"><Check className="size-3" />শেষ</span>}
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", KIND_STYLE[d.kind])}>{KIND[d.kind]}</span>
                <ChevronDown className="fold-chevron size-4 shrink-0 text-muted-foreground" />
              </>}>
              <DayPlan day={d} topics={topics} act={act} live={isToday} />
              {t.length > 0 && !isToday && <Button variant="link" size="sm" className="h-auto px-0" onClick={() => setJumping(d.n)}>আজকে দিন {bn(d.n)} ধরো</Button>}
            </Fold>
          );
        })}
      </div>
      <JumpDialog n={jumping} st={st} today={today} close={() => setJumping(null)} confirm={(n) => { setJumping(null); plan.jump(n); }} />
    </div>
  );
}

/** রুটিনের দিন বদলানোর আগে নিশ্চিত করা; কী বদলাবে তা পরিষ্কার করে বলে */
function JumpDialog({ n: open, st, today, close, confirm }: { n: number | null; st: Status; today: number; close: () => void; confirm: (n: number) => void }) {
  // বন্ধ হওয়ার অ্যানিমেশনের সময়ও শেষ দেখানো দিনটাই থাকে, "দিন ০" দেখায় না
  const [n, setN] = useState<number | null>(open);
  if (open !== null && open !== n) setN(open);
  const now = st.kind === "on" ? st.n : null;
  const lines: string[] = [];
  if (n !== null) {
    if (st.kind === "on") {
      lines.push(`এখন রুটিনের দিন ${bn(st.n)} চলছে।`);
      if (n > st.n) lines.push(`মাঝের ${bn(n - st.n - 1)}টি দিন বাদ পড়বে।`);
      else lines.push(`দিন ${bn(n)} থেকে আবার পড়া শুরু হবে।`);
      if (st.pauseNext) lines.push("কাল থেকে যে বিরতি ঠিক করা ছিল, সেটা বাতিল হয়ে যাবে।");
    } else if (st.kind === "paused") lines.push("রুটিন এখন বিরতিতে আছে। এটা নিশ্চিত করলে বিরতি শেষ হয়ে যাবে।");
    else if (st.kind === "soon") lines.push(`রুটিন ${fmtDay(st.start)} থেকে শুরু হওয়ার কথা। এটা নিশ্চিত করলে আজ থেকেই শুরু হবে।`);
    else if (st.kind === "over") lines.push("১৮০ দিনের রুটিন শেষ হয়ে গিয়েছিল। এটা নিশ্চিত করলে রুটিন আবার চালু হবে।");
  }
  return (
    <AlertDialog open={open !== null} onOpenChange={(o) => !o && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>আজকে দিন {bn(n ?? 0)} ধরবে?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {lines.map((l) => <p key={l}>{l}</p>)}
              <p>আজ ({fmtDay(today)}) থেকে দিন {bn(n ?? 0)} শুরু হবে, তারপর রোজ একদিন করে এগোবে। আগের দিনগুলোর টিক আর পড়ার হিসাব যেমন আছে তেমনই থাকবে।</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>বাদ দাও</AlertDialogCancel>
          <AlertDialogAction onClick={() => n !== null && confirm(n)}>{now !== null && n !== null && n < now ? `হ্যাঁ, দিন ${bn(n)}-এ ফিরে যাও` : `হ্যাঁ, দিন ${bn(n ?? 0)} ধরো`}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
