"use client";

import { useState } from "react";
import { CheckCircle2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bn, dayOf, fmtDay, fmtTime } from "@/lib/stats";
import type { Topic } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Actions } from "./App";
import { Bubble } from "./common";

/** "লেকচার-১৫" থেকে গোল ঘরের জন্য ছোট নম্বর */
export const shortNo = (t: Topic, i: number) => {
  const m = t.no.match(/[০-৯\d]+/);
  return bn(m ? m[0].replace(/^[0০](?=.)/, "") : i + 1);
};

export default function Row({ t, label, act, tag, editable }: { t: Topic; label: string; act: Actions; tag?: string; editable?: boolean }) {
  const [open, setOpen] = useState(false);
  const done = t.doneAt !== null;
  const long = t.items.length > 3;
  const items = open || !long ? t.items : t.items.slice(0, 3);
  return (
    <li id={`ch-${t.id}`} className="group flex scroll-mt-24 items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40">
      <button role="checkbox" aria-checked={done} aria-label={`${tag ? tag + " " : ""}${t.no} ${t.items[0] ?? ""}`}
        className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 touch:-m-1 touch:p-1 active:scale-95 transition-transform" onClick={() => act.toggle(t)}>
        <Bubble on={done} label={label} className="hover:border-primary" />
      </button>
      <div className="min-w-0 flex-1 space-y-1 pt-0.5">
        <p className={cn("text-sm leading-relaxed", done && "text-muted-foreground")}>
          {items.length ? items.join("; ") : t.no}
          {long && (
            <button className="ml-1.5 text-xs font-medium text-primary hover:underline touch:-my-2 touch:px-1 touch:py-2" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? "কম দেখাও" : `আরও ${bn(t.items.length - 3)}টি`}
            </button>
          )}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium">{tag ? `${tag}, ${t.no}` : t.no}</span>
          {done && <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="size-3" />{fmtDay(dayOf(t.doneAt!))}, {fmtTime(t.doneAt!)}</span>}
        </p>
      </div>
      {editable && (
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground opacity-100 desk:opacity-0 desk:group-hover:opacity-100 desk:focus-visible:opacity-100"
          aria-label={`${t.no} এডিট করো`} onClick={() => act.edit(t)}>
          <Pencil />
        </Button>
      )}
    </li>
  );
}
