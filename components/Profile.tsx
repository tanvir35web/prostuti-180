"use client";

import { CalendarCheck2, CalendarDays, Flame, Settings as SettingsIcon, Sparkles, Target, Trophy, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress as Bar } from "@/components/ui/progress";
import type { User } from "@/lib/auth";
import type { PlanState } from "@/lib/db";
import { DAYS, phaseOf } from "@/lib/routine";
import { bn, fmtDay, pct, type Habit, type SubjectStat } from "@/lib/stats";
import { statusOf } from "@/lib/timeline";
import { MARKS } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar, SUBJECT_STYLE, SubjectDot } from "./common";
import Progress from "./Progress";

/** রুটিন এখন কোথায়, এক লাইনে */
function routineText(plan: PlanState | null, today: number) {
  if (!plan) return "রুটিন আনা হচ্ছে…";
  const st = statusOf(plan.timeline, today);
  switch (st.kind) {
    case "none": return "রুটিন এখনো শুরু হয়নি";
    case "soon": return `রুটিন শুরু ${fmtDay(st.start)}`;
    case "paused": return `রুটিন বিরতিতে · ফিরে দিন ${bn(st.resume)}`;
    case "over": return `${bn(DAYS)} দিনের রুটিন শেষ`;
    case "on": return `দিন ${bn(st.n)} / ${bn(DAYS)} · ${phaseOf(st.n)}`;
  }
}

function Stat({ icon: Icon, tone, label, value }: { icon: LucideIcon; tone: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background/50 p-3 sm:p-4">
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", tone)}><Icon className="size-[1.125rem]" /></span>
      <div className="min-w-0">
        <dt className="truncate text-xs text-muted-foreground">{label}</dt>
        <dd className="text-lg font-semibold tracking-tight tabular-nums sm:text-xl">{value}</dd>
      </div>
    </div>
  );
}

/** প্রোফাইল: উপরে নাম আর মূল হিসাব, তারপর বিষয়ভিত্তিক অগ্রগতি, নিচে পড়ার পুরো হিসাব */
export default function Profile({ user, stats, total, h, today, rest, plan }: {
  user: User; stats: SubjectStat[]; total: number; h: Habit; today: number; rest: (day: number) => boolean; plan: PlanState | null;
}) {
  const header = (
    <div className="mb-6 space-y-6">
      {/* আজকের অনুপ্রেরণা কার্ডের মতো: পুরো কার্ড এক রঙ, এক কোণ থেকে হালকা আভা */}
      <Card className="relative gap-0 overflow-hidden bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6">
        <Button asChild variant="ghost" size="icon" className="absolute top-3 right-3 text-muted-foreground" aria-label="সেটিংস">
          <a href="#settings"><SettingsIcon /></a>
        </Button>
        <div className="flex items-center gap-4 pr-10 sm:gap-5">
          <Avatar name={user.name}
            className="size-16 bg-gradient-to-br from-primary to-[color-mix(in_oklch,var(--primary),black_25%)] text-2xl font-semibold text-white shadow-lg shadow-primary/20 sm:size-20 sm:text-3xl" />
          <div className="min-w-0 space-y-1.5">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{user.name || "নাম যোগ করা হয়নি"}</h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" />{routineText(plan, today)}</span>
              {h.first !== null && <span className="inline-flex items-center gap-1.5"><Sparkles className="size-3.5" />পড়া শুরু {fmtDay(h.first)}</span>}
            </p>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Target} tone="bg-primary/10 text-primary" label="সিলেবাস শেষ" value={pct(total)} />
          <Stat icon={Flame} tone="bg-orange-500/10 text-orange-500" label="এখন টানা" value={`${bn(h.current)} দিন`} />
          <Stat icon={Trophy} tone="bg-amber-500/10 text-amber-500" label="সেরা টানা" value={`${bn(h.best)} দিন`} />
          <Stat icon={CalendarCheck2} tone="bg-emerald-500/10 text-emerald-500" label="শেষ ৩০ দিনে পড়া" value={`${bn(h.hit)} / ${bn(h.due)}`} />
        </dl>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>বিষয়ভিত্তিক অগ্রগতি</CardTitle>
          <CardDescription>কোন বিষয়ে কতটা এগোলে। চাপ দিলে সেই বিষয়ের চ্যাপ্টার খোলে।</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => {
            const v = (s.score / MARKS) * 100;
            return (
              <a key={s.id} href={`#subjects/${s.id}`} className="group space-y-3 rounded-xl border p-4 transition-colors hover:bg-muted/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium"><SubjectDot id={s.id} className="size-2.5" />{s.name}</span>
                  <span className={cn("text-lg font-semibold tabular-nums", SUBJECT_STYLE[s.id].text)}>{pct(v)}</span>
                </div>
                <Bar value={v} className={cn("h-1.5", SUBJECT_STYLE[s.id].bar)} />
                <p className="text-xs text-muted-foreground tabular-nums">{bn(s.topics.length)}টির মধ্যে {bn(s.done)}টি চ্যাপ্টার শেষ</p>
              </a>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
  return <Progress stats={stats} h={h} today={today} rest={rest} header={header} />;
}
