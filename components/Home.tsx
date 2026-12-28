"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { bn, fmtDay, pct, type SubjectStat } from "@/lib/stats";
import { MARKS } from "@/lib/types";
import { QUOTES, quoteFor } from "@/lib/quotes";
import { statusOf } from "@/lib/timeline";
import { cn } from "@/lib/utils";
import { Quote } from "lucide-react";
import { SUBJECT_STYLE, SubjectDot } from "./common";
import { TodayPlan, type PlanProps } from "./Plan";

/** প্রতিদিন একটি অনুপ্রেরণার কথা */
function DailyQuote({ today, routineDay }: { today: number; routineDay: number | null }) {
  const { index, text } = quoteFor(today, routineDay);
  return (
    <Card className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-card to-card">
      <Quote aria-hidden="true" className="pointer-events-none absolute -top-2 -right-2 size-24 rotate-180 text-primary/[0.04]" />
      <CardHeader>
        <CardDescription className="text-xs font-medium tracking-wide text-primary">আজকের অনুপ্রেরণা</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <blockquote className="text-base leading-relaxed font-medium text-pretty">{text}</blockquote>
        <p className="text-xs text-muted-foreground tabular-nums">{bn(index + 1)} / {bn(QUOTES.length)}</p>
      </CardContent>
    </Card>
  );
}

/** পুরো সিলেবাসের কত শতাংশ শেষ, তার গোল রিং */
function Ring({ value }: { value: number }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-muted" />
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-primary transition-[stroke-dashoffset] duration-700"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold tracking-tight tabular-nums">{pct(value)}</span>
        <span className="text-xs text-muted-foreground">শেষ হয়েছে</span>
      </div>
    </div>
  );
}

export default function Home({ stats, total, plan }: { stats: SubjectStat[]; total: number; plan: PlanProps }) {
  const all = stats.reduce((n, s) => n + s.topics.length, 0);
  const done = stats.reduce((n, s) => n + s.done, 0);
  const st = plan.state ? statusOf(plan.state.timeline, plan.today) : null;
  const routineDay = st?.kind === "on" ? st.n : null;
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">{fmtDay(plan.today)}</p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">আজকের প্রস্তুতি</h1>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <TodayPlan {...plan} />
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>সামগ্রিক অগ্রগতি</CardTitle>
              <CardDescription>{bn(all)}টি চ্যাপ্টারের মধ্যে {bn(done)}টি শেষ</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex justify-center"><Ring value={total} /></div>
              <ul className="space-y-3.5">
                {stats.map((s) => (
                  <li key={s.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <a href={`#subjects/${s.id}`} className="flex items-center gap-2 font-medium hover:underline"><SubjectDot id={s.id} />{s.name}</a>
                      <span className="tabular-nums text-muted-foreground">{bn(s.done)}/{bn(s.topics.length)} · <span className="font-medium text-foreground">{pct((s.score / MARKS) * 100)}</span></span>
                    </div>
                    <Progress value={(s.score / MARKS) * 100} className={cn("h-1.5", SUBJECT_STYLE[s.id].bar)} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <DailyQuote today={plan.today} routineDay={routineDay} />
        </div>
      </div>
    </div>
  );
}
