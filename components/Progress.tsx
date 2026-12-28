"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck2, ChevronLeft, ChevronRight, Flame, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WEEK, bn, dayFrom, fmtDay, fmtShort, fmtTime, monthName, pct, scoreHistory, ymd, type Habit, type SubjectStat } from "@/lib/stats";
import { fullName } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageHeader, SubjectDot } from "./common";

export default function Progress({ stats, h, today, rest }: { stats: SubjectStat[]; h: Habit; today: number; rest: (day: number) => boolean }) {
  const [more, setMore] = useState(false);
  const name = (id: string) => stats.find((s) => s.id === id)!.name;
  const log = [...h.byDay.entries()].sort((a, b) => b[0] - a[0]);

  if (h.first === null) {
    return (
      <div>
        <PageHeader title="অগ্রগতি" />
        <Card className="items-center gap-3 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"><ChartPlaceholder /></span>
          <p className="font-medium">এখনো কোনো হিসাব নেই</p>
          <p className="max-w-sm text-sm text-muted-foreground">পড়া শুরু হলে এখানে ধারাবাহিকতা, গ্যাপ আর অগ্রগতির গ্রাফ দেখা যাবে।</p>
        </Card>
      </div>
    );
  }
  const facts = [
    { label: "এখন টানা", value: `${bn(h.current)} দিন`, icon: Flame, tone: "text-orange-500 bg-orange-500/10" },
    { label: "সেরা টানা", value: `${bn(h.best)} দিন`, icon: Trophy, tone: "text-amber-500 bg-amber-500/10" },
    { label: "শেষ ৩০ দিনে পড়া", value: `${bn(h.hit)} / ${bn(h.due)}`, icon: CalendarCheck2, tone: "text-primary bg-primary/10" },
  ];
  return (
    <div>
      <PageHeader title="অগ্রগতি" description="পড়ার ধারাবাহিকতা, গ্যাপ আর সিলেবাস কতটা শেষ হলো।" />
      <div className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-3">
          {facts.map((f) => (
            <Card key={f.label} className="flex-row items-center gap-4 p-5">
              <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", f.tone)}><f.icon className="size-5" /></span>
              <div>
                <dt className="text-sm text-muted-foreground">{f.label}</dt>
                <dd className="text-2xl font-semibold tracking-tight tabular-nums">{f.value}</dd>
              </div>
            </Card>
          ))}
        </dl>

        <div className="grid gap-6 lg:grid-cols-2">
          <Calendar h={h} today={today} name={name} rest={rest} />
          <Card>
            <CardHeader>
              <CardTitle>গ্যাপ</CardTitle>
              <CardDescription>যেসব দিনে পড়া হয়নি (ছুটি ও বিরতির দিন বাদে)</CardDescription>
            </CardHeader>
            <CardContent>
              {h.gaps.length ? (
                <ul className="divide-y rounded-lg border">
                  {h.gaps.slice(0, 6).map((g) => (
                    <li key={g.from} className="flex items-center justify-between px-4 py-3 text-sm">
                      <span>{g.days === 1 ? fmtShort(g.from) : `${fmtShort(g.from)} থেকে ${fmtShort(g.to)}`}</span>
                      <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive tabular-nums">{bn(g.days)} দিন</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">কোনো গ্যাপ নেই। দারুণ!</p>}
            </CardContent>
          </Card>
          <ScoreLine data={scoreHistory(stats, h, today)} />
          <DayBars h={h} today={today} />
        </div>

        {log.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>শেষ করা চ্যাপ্টার</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-6 border-l pl-6">
                {(more ? log : log.slice(0, 7)).map(([d, list]) => (
                  <li key={d} className="relative">
                    <span className="absolute top-1.5 -left-[1.85rem] size-2.5 rounded-full bg-primary ring-4 ring-card" />
                    <h3 className="mb-2 text-sm font-medium">{fmtDay(d)}</h3>
                    <ul className="space-y-1.5">
                      {list.map((t) => (
                        <li key={t.id} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <SubjectDot id={t.subject} className="mt-1.5" />
                          <span className="flex-1"><span className="text-foreground">{name(t.subject)}</span>, {fullName(t)}</span>
                          <time className="shrink-0 text-xs">{fmtTime(t.doneAt!)}</time>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
              {log.length > 7 && <Button variant="outline" className="mt-6" onClick={() => setMore(!more)}>{more ? "কম দেখাও" : "সব দেখাও"}</Button>}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

const ChartPlaceholder = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 20h18M5 15l4-4 4 3 6-7" /></svg>
);

const CELL: Record<string, string> = {
  future: "text-muted-foreground/40",
  before: "bg-muted/60 text-muted-foreground",
  miss: "bg-destructive/10 text-destructive",
  open: "border border-dashed border-primary/50 text-foreground",
};
const LEVEL = ["", "bg-primary/25 text-foreground", "bg-primary/60 text-primary-foreground", "bg-primary text-primary-foreground"];

function Calendar({ h, today, name, rest }: { h: Habit; today: number; name: (id: string) => string; rest: (day: number) => boolean }) {
  const t = ymd(today);
  const [back, setBack] = useState(0);
  const [pick, setPick] = useState(today);
  const first = dayFrom(t.y, t.m - back, 1);
  const { y, m, w } = ymd(first);
  const count = dayFrom(y, m + 1, 1) - first;
  const start = ymd(h.first!);
  const maxBack = (t.y - start.y) * 12 + t.m - start.m;
  const list = h.byDay.get(pick) ?? [];
  const go = (by: number) => {
    const nb = back + by;
    setBack(nb);
    setPick(nb === 0 ? today : dayFrom(t.y, t.m - nb + 1, 1) - 1);
  };
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{monthName(m)} {bn(y)}</CardTitle>
        <div className="flex gap-1">
          <Button variant="outline" size="icon-sm" aria-label="আগের মাস" disabled={back >= maxBack} onClick={() => go(1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label="পরের মাস" disabled={back === 0} onClick={() => go(-1)}><ChevronRight /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEK.map((d) => <span key={d} className="pb-1 text-xs font-medium text-muted-foreground">{d}</span>)}
          {Array.from({ length: count }, (_, i) => {
            const d = first + i;
            const n = h.active.has(d) ? 1 + (h.byDay.get(d)?.length ?? 0) : 0;
            const state = d > today ? "future" : n ? "on" : d < h.first! || rest(d) ? "before" : d === today ? "open" : "miss";
            return (
              <button key={d} style={i === 0 ? { gridColumnStart: w + 1 } : undefined} disabled={d > today} aria-pressed={d === pick}
                aria-label={`${fmtDay(d)}, ${n > 1 ? `${bn(n - 1)}টি চ্যাপ্টার শেষ` : n ? "পড়া হয়েছে" : state === "before" ? "ছুটি" : "পড়া হয়নি"}`}
                onClick={() => setPick(d)}
                className={cn("flex h-9 items-center justify-center rounded-md sm:h-10 text-xs font-medium tabular-nums transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  state === "on" ? LEVEL[Math.min(n, 3)] : CELL[state], d === pick && "ring-2 ring-foreground/70 ring-offset-1 ring-offset-card")}>
                {bn(i + 1)}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-destructive/15" />গ্যাপ</span>
          <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-primary/25" />পড়েছো</span>
          <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-primary/60" />চ্যাপ্টার শেষ</span>
          <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-primary" />২টি বা বেশি</span>
        </div>
        <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
          <p className="mb-1 font-medium">{fmtShort(pick)}</p>
          {list.length
            ? <ul className="space-y-1 text-muted-foreground">{list.map((x) => <li key={x.id} className="flex items-start gap-2"><SubjectDot id={x.subject} className="mt-1.5" />{name(x.subject)}, {fullName(x)}</li>)}</ul>
            : <p className="text-muted-foreground">{h.active.has(pick) ? "পড়া হয়েছে" : pick < h.first! || rest(pick) ? "ছুটি বা বিরতি" : "পড়া হয়নি"}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

/** কনটেইনারের আসল চওড়া মাপে, যাতে ফোনে লেখা ছোট না হয় */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}

const niceMax = (v: number) => [2, 4, 8, 12, 20, 40, 60, 80, 100].find((n) => n >= v) ?? 100;
const AXIS = "fill-muted-foreground text-[11px]";

function ScoreLine({ data }: { data: { day: number; score: number }[] }) {
  const [ref, W] = useWidth();
  const [hot, setHot] = useState<number | null>(null);
  const H = 220, L = 46, R = 14, T = 16, B = 26;
  const end = data[data.length - 1];
  const max = niceMax(end.score);
  const x = (i: number) => L + (i / Math.max(1, data.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = data.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.score).toFixed(1)}`).join("");
  const i = hot ?? data.length - 1;
  const p = data[i];
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHot(Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left - L) / (W - L - R)) * (data.length - 1)))));
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") setHot(Math.max(0, i - 1));
    else if (e.key === "ArrowRight") setHot(Math.min(data.length - 1, i + 1));
    else return;
    e.preventDefault();
  };
  return (
    <Card>
      <CardHeader>
        <CardDescription>সামগ্রিক অগ্রগতি · {fmtDay(p.day)}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{pct(p.score)}<span className="text-sm font-normal text-muted-foreground"> শেষ</span></CardTitle>
      </CardHeader>
      <CardContent>
        <div ref={ref} className="w-full">
          {W > 0 && (
            <svg width={W} height={H} role="img" tabIndex={0} className="touch-none outline-none" aria-label={`${fmtDay(data[0].day)} থেকে ${fmtDay(end.day)}, অগ্রগতি ০% থেকে ${pct(end.score)}`}
              onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHot(null)} onKeyDown={key} onBlur={() => setHot(null)}>
              <defs>
                <linearGradient id="scoreFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, max / 2, max].map((v) => <g key={v}><line className="stroke-border" strokeDasharray="3 3" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className={AXIS} x={L - 8} y={y(v) + 4} textAnchor="end">{pct(v)}</text></g>)}
              <path d={`${path}L${x(data.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="url(#scoreFill)" />
              <path d={path} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="stroke-primary" />
              {hot !== null && <line className="stroke-muted-foreground/50" x1={x(i)} x2={x(i)} y1={T} y2={y(0)} />}
              <circle cx={x(i)} cy={y(p.score)} r="5" strokeWidth="2.5" className="fill-card stroke-primary" />
              <text className={AXIS} x={L} y={H - 6}>{fmtShort(data[0].day)}</text>
              <text className={AXIS} x={W - R} y={H - 6} textAnchor="end">আজ</text>
            </svg>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function DayBars({ h, today }: { h: Habit; today: number }) {
  const [ref, W] = useWidth();
  const [hot, setHot] = useState(13);
  const days = Array.from({ length: 14 }, (_, i) => ({ day: today - 13 + i, n: h.byDay.get(today - 13 + i)?.length ?? 0 }));
  const H = 220, T = 20, B = 26;
  const max = Math.max(3, ...days.map((d) => d.n));
  const band = W / 14, bw = Math.min(22, band - 6);
  const sum = days.reduce((a, d) => a + d.n, 0);
  const p = days[hot];
  return (
    <Card>
      <CardHeader>
        <CardDescription>গত ১৪ দিনে {bn(sum)}টি চ্যাপ্টার · {fmtDay(p.day)}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{bn(p.n)}টি<span className="text-sm font-normal text-muted-foreground"> চ্যাপ্টার শেষ</span></CardTitle>
      </CardHeader>
      <CardContent>
        <div ref={ref} className="w-full">
          {W > 0 && (
            <svg width={W} height={H} role="img" className="touch-none" aria-label={days.map((d) => `${fmtShort(d.day)} ${bn(d.n)}টি`).join(", ")} onPointerLeave={() => setHot(13)}>
              <line className="stroke-border" x1="0" x2={W} y1={H - B} y2={H - B} />
              {days.map((d, i) => {
                const x = i * band + (band - bw) / 2, bh = Math.max(d.n ? 4 : 2, (d.n / max) * (H - T - B)), y = H - B - bh, r = Math.min(5, bh / 2);
                return (
                  <g key={d.day} onPointerEnter={() => setHot(i)} onPointerDown={() => setHot(i)}>
                    <rect x={i * band} y="0" width={band} height={H} fill="transparent" />
                    <path d={`M${x} ${H - B}V${y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${H - B}Z`}
                      className={cn("transition-colors", d.n === 0 ? "fill-muted" : hot === i ? "fill-primary" : "fill-primary/45")} />
                    {d.n > 0 && hot === i && <text className="fill-foreground text-[11px] font-medium" x={x + bw / 2} y={y - 6} textAnchor="middle">{bn(d.n)}</text>}
                    {i % 2 === 1 && <text className={AXIS} x={x + bw / 2} y={H - 6} textAnchor="middle">{bn(ymd(d.day).d)}</text>}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
