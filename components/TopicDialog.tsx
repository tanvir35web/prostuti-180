"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { fromInput, toInput } from "@/lib/stats";
import type { Topic } from "@/lib/types";

interface Props {
  topic: Topic;
  isNew: boolean;
  siblings: Topic[];
  close: () => void;
  save: (t: Topic) => void;
  reorder: (t: Topic[]) => void;
  remove: (t: Topic) => void;
}

export default function TopicDialog({ topic, isNew, siblings, close, save, reorder, remove }: Props) {
  const [no, setNo] = useState(topic.no);
  const [items, setItems] = useState(topic.items.join("\n"));
  const [section, setSection] = useState(topic.section);
  const [when, setWhen] = useState(topic.doneAt === null ? "" : toInput(topic.doneAt));
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState("");

  // তালিকার সর্বশেষ অবস্থা; উপরে/নিচে সরালে এটাই বদলায়।
  const at = siblings.findIndex((t) => t.id === topic.id);
  const live = siblings[at] ?? topic;
  const move = (by: -1 | 1) => {
    const list = [...siblings];
    [list[at], list[at + by]] = [list[at + by], list[at]];
    reorder(list.map((t, i) => ({ ...t, order: i + 1 })).filter((t) => siblings.find((s) => s.id === t.id)!.order !== t.order));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = items.split("\n").map((l) => l.trim()).filter(Boolean);
    let doneAt = live.doneAt;
    if (doneAt !== null && when !== toInput(topic.doneAt ?? doneAt)) {
      doneAt = fromInput(when);
      if (!Number.isFinite(doneAt)) return setErr("শেষ করার তারিখ ও সময় ঠিকমতো দাও।");
      if (doneAt > Date.now() + 60_000) return setErr("শেষ করার সময় ভবিষ্যতে হতে পারে না।");
    }
    if (!no.trim()) return setErr("চ্যাপ্টারের নাম বা নম্বর লেখো।");
    if (lines.length > 100 || lines.some((l) => l.length > 1000)) return setErr("টপিক সর্বোচ্চ ১০০টি, প্রতিটি ১০০০ অক্ষরের মধ্যে রাখো।");
    save({ ...live, no: no.trim(), items: lines, section: section.trim(), doneAt });
    close();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{isNew ? "নতুন চ্যাপ্টার" : "চ্যাপ্টার এডিট"}</DialogTitle>
            <DialogDescription>ভেতরের টপিকগুলো প্রতি লাইনে একটি করে লেখো।</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="t-no">নাম বা নম্বর</Label>
                <Input id="t-no" value={no} maxLength={200} placeholder="যেমন: লেকচার-২২" onChange={(e) => setNo(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="t-sec">বিভাগ <span className="font-normal text-muted-foreground">(ঐচ্ছিক)</span></Label>
                <Input id="t-sec" value={section} maxLength={200} onChange={(e) => setSection(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-items">ভেতরের টপিক</Label>
              <Textarea id="t-items" rows={6} value={items} onChange={(e) => setItems(e.target.value)} />
            </div>
            {topic.doneAt !== null && (
              <div className="space-y-2">
                <Label htmlFor="t-when">কবে শেষ করেছো</Label>
                <Input id="t-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
              </div>
            )}
          </div>

          {!isNew && (
            <>
              <Separator />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={at <= 0} onClick={() => move(-1)}><ArrowUp />উপরে সরাও</Button>
                <Button type="button" variant="outline" size="sm" disabled={at < 0 || at === siblings.length - 1} onClick={() => move(1)}><ArrowDown />নিচে সরাও</Button>
                <Button type="button" variant="destructive" size="sm" className="ml-auto" onClick={() => { if (sure) { remove(live); close(); } else setSure(true); }}>
                  <Trash2 />{sure ? "হ্যাঁ, মুছে ফেলো" : "মুছে ফেলো"}
                </Button>
              </div>
            </>
          )}

          {err && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>বাদ দাও</Button>
            <Button type="submit">{isNew ? "যোগ করো" : "সেভ করো"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
