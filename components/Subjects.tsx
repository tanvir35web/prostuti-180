"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { bn, pct, type SubjectStat } from "@/lib/stats";
import { fullName, type SubjectId, type Topic } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Actions } from "./App";
import { PageHeader, SUBJECT_STYLE, SubjectDot } from "./common";
import Row, { shortNo } from "./Row";

const pctOf = (s: SubjectStat) => (s.topics.length ? (s.done / s.topics.length) * 100 : 0);

/**
 * তালিকায় সেই চ্যাপ্টারে নিয়ে গিয়ে কিছুক্ষণ আলো জ্বালায়।
 * বিষয় বদলালে App পেজের উপরে স্ক্রল করে, তাই একটু পরে চালানো হয়।
 */
function goTo(id: string) {
  setTimeout(() => {
    const el = document.getElementById(`ch-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("row-flash");
    void el.offsetWidth; // অ্যানিমেশন আবার চালাতে
    el.classList.add("row-flash");
  }, 120);
}

/** একটি বিষয়ের কার্ড: নাম, কতটা শেষ, আর প্রতিটি চ্যাপ্টারের ছোট টাইল */
function SubjectCard({ s, active, select, open }: { s: SubjectStat; active: boolean; select: () => void; open: (t: Topic) => void }) {
  const style = SUBJECT_STYLE[s.id];
  return (
    <div
      onClick={select}
      className={cn(
        "group/card relative flex cursor-pointer flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs transition-all hover:shadow-md",
        active ? cn("ring-3", style.ring) : "hover:border-foreground/20",
      )}
    >
      {/* কার্ড বাছাইয়ের আসল বোতাম (কিবোর্ড আর স্ক্রিন রিডারের জন্য) */}
      <button role="tab" aria-selected={active} onClick={(e) => { e.stopPropagation(); select(); }}
        className="flex items-start justify-between gap-3 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="space-y-0.5">
          <span className="flex items-center gap-2 font-medium"><SubjectDot id={s.id} className="size-2.5" />{s.name}</span>
          <span className="block text-xs text-muted-foreground">{bn(s.topics.length)}টির মধ্যে {bn(s.done)}টি শেষ</span>
        </span>
        <span className={cn("text-xl font-semibold tracking-tight tabular-nums", style.text)}>{pct(pctOf(s))}</span>
      </button>

      <ol className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1.5 desk:grid-cols-[repeat(auto-fill,minmax(1.375rem,1fr))] desk:gap-1" aria-label={`${s.name}-এর চ্যাপ্টার`}>
        {s.topics.map((t, i) => {
          const done = t.doneAt !== null;
          return (
            <li key={t.id}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    aria-label={`${fullName(t)}${done ? ", শেষ" : ""}`}
                    onClick={(e) => { e.stopPropagation(); open(t); }}
                    className={cn(
                      "flex aspect-square w-full items-center justify-center rounded-[5px] text-xs font-medium desk:text-[10px] touch:rounded-md tabular-nums transition-transform outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring",
                      done ? cn(style.dot, "text-white") : "bg-muted text-muted-foreground/70 hover:bg-muted-foreground/20",
                    )}
                  >
                    {shortNo(t, i)}
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="font-medium">{t.no}{done && " · শেষ"}</p>
                  {t.items.length > 0 && <p className="opacity-80">{t.items.join("; ")}</p>}
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function Subjects({ stats, subject, act }: { stats: SubjectStat[]; subject: SubjectId; act: Actions }) {
  const s = stats.find((x) => x.id === subject)!;
  const select = (id: SubjectId) => { window.location.hash = `subjects/${id}`; };
  return (
    <div>
      <PageHeader title="চ্যাপ্টার" description="বিষয়ের কার্ডে চাপ দিলে তার তালিকা খোলে। ছোট ঘরে চাপ দিলে সেই চ্যাপ্টারে নিয়ে যায়।">
        <Button onClick={() => act.add(subject)}><Plus />চ্যাপ্টার যোগ করো</Button>
      </PageHeader>

      {/* চ্যাপ্টার ম্যাপ: চার বিষয় পাশাপাশি; কার্ডগুলোই ট্যাবের কাজ করে */}
      <div role="tablist" aria-label="বিষয়" className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((x) => (
          <SubjectCard key={x.id} s={x} active={x.id === subject} select={() => select(x.id)}
            open={(t) => { if (x.id !== subject) select(x.id); goTo(t.id); }} />
        ))}
      </div>

      <Card role="tabpanel" aria-label={s.name} className="gap-0 overflow-hidden p-0">
        <div className="space-y-3 border-b px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold"><SubjectDot id={s.id} className="size-2.5" />{s.name}</h2>
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{bn(s.done)}</span> / {bn(s.topics.length)} চ্যাপ্টার শেষ
            </p>
          </div>
          <Progress value={pctOf(s)} className={cn("h-1.5", SUBJECT_STYLE[s.id].bar)} />
        </div>
        {s.topics.length ? (
          <ul className="divide-y">
            {s.topics.map((t, i) => [
              t.section && t.section !== s.topics[i - 1]?.section && (
                <li key={`h-${t.id}`} className="bg-muted/50 px-4 py-2">
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t.section}</h3>
                </li>
              ),
              <Row key={t.id} t={t} label={shortNo(t, i)} act={act} editable />,
            ])}
          </ul>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">কোনো চ্যাপ্টার নেই।</p>
        )}
      </Card>
    </div>
  );
}
