"use client";

import { Settings as SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { User } from "@/lib/auth";
import { bn, pct, type Habit, type SubjectStat } from "@/lib/stats";
import { Avatar } from "./common";
import Progress from "./Progress";

/** প্রোফাইল: উপরে নাম, নিচে পড়ার পুরো হিসাব (আগের অগ্রগতি পেজ) */
export default function Profile({ user, stats, total, h, today, rest }: {
  user: User; stats: SubjectStat[]; total: number; h: Habit; today: number; rest: (day: number) => boolean;
}) {
  const all = stats.reduce((n, s) => n + s.topics.length, 0);
  const done = stats.reduce((n, s) => n + s.done, 0);
  const header = (
    <Card className="relative mb-6 flex-row items-center gap-4 overflow-hidden p-5 sm:gap-5 sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-transparent" />
      <Avatar name={user.name} className="relative size-16 text-2xl sm:size-20 sm:text-3xl" />
      <div className="relative min-w-0 flex-1 space-y-1">
        <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{user.name || "নাম যোগ করা হয়নি"}</h1>
        <p className="text-sm text-muted-foreground">{bn(all)}টি চ্যাপ্টারের মধ্যে {bn(done)}টি শেষ · <span className="font-medium text-foreground">{pct(total)}</span></p>
      </div>
      <Button asChild variant="outline" size="icon" className="relative shrink-0" aria-label="সেটিংস">
        <a href="#settings"><SettingsIcon /></a>
      </Button>
    </Card>
  );
  return <Progress stats={stats} h={h} today={today} rest={rest} header={header} />;
}
