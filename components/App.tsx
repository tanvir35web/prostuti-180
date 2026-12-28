"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BookOpen, CalendarDays, ChartNoAxesCombined, House, Settings as SettingsIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { onAuthStateChanged, type User } from "@/lib/auth";
import * as db from "@/lib/db";
import { dayOf, habit, subjectStats } from "@/lib/stats";
import { isRest, jumpTo, pauseFrom, resume, startOn, type Timeline } from "@/lib/timeline";
import { SUBJECTS, type SubjectId, type Topic } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Logo, Splash, SyncBadge } from "./common";
import Home from "./Home";
import Login from "./Login";
import Routine, { type PlanActions, type PlanProps } from "./Plan";
import Progress from "./Progress";
import Settings from "./Settings";
import Subjects from "./Subjects";
import TopicDialog from "./TopicDialog";

export interface Actions {
  toggle: (t: Topic) => void;
  edit: (t: Topic) => void;
  add: (s: SubjectId) => void;
}

const NAV: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "home", label: "আজ", icon: House },
  { id: "routine", label: "রুটিন", icon: CalendarDays },
  { id: "subjects", label: "চ্যাপ্টার", icon: BookOpen },
  { id: "progress", label: "অগ্রগতি", icon: ChartNoAxesCombined },
  { id: "settings", label: "সেটিংস", icon: SettingsIcon },
];

const subHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((r) => r.active?.postMessage({ type: "CACHE", urls: performance.getEntriesByType("resource").map((e) => e.name) }))
        .catch((e) => console.warn("service worker", e));
    }
    return onAuthStateChanged(setUser);
  }, []);

  if (user === undefined) return <Splash text="খোলা হচ্ছে…" />;
  if (!user) return <Login />;
  return <Shell key={user.uid} user={user} />;
}

function Shell({ user }: { user: User }) {
  const uid = user.uid;
  const [topics, setTopics] = useState<Topic[]>([]);
  const [sync, setSync] = useState<db.Sync>("saving");
  const [plan, setPlanState] = useState<db.PlanState | null>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [today, setToday] = useState(() => dayOf(Date.now()));
  const [editing, setEditing] = useState<{ topic: Topic; isNew: boolean } | null>(null);
  const hash = useSyncExternalStore(subHash, () => window.location.hash, () => "");

  // কোনো নোটিফিকেশন দেখানো হয় না। লেখা ব্যর্থ হলে lib/db.ts সার্ভার থেকে আবার এনে স্ক্রিন ঠিক করে দেয়।
  const guard = useCallback((p: Promise<unknown>) => { p.catch((e) => console.error(e)); }, []);

  useEffect(() => {
    const stop = db.watchTopics(uid, (t, s) => {
      setTopics(t);
      setSync(s);
      if (t.length) setReady(true);
    }, (e) => {
      console.error(e);
      setProblem((e as { status?: number }).status === 401
        ? "লগইনের মেয়াদ শেষ। আবার লগইন করো।"
        : "ডাটাবেস পড়া যাচ্ছে না। MongoDB চালু আছে কি না দেখো।");
    });
    const stopPlan = db.watchPlan(uid, setPlanState);
    db.seedOnce(uid).then(() => setReady(true)).catch((e) => {
      console.error(e);
      setProblem((e as { status?: number }).status
        ? "সার্ভারে চ্যাপ্টারগুলো বসানো যায়নি। MongoDB চালু আছে কি না দেখো।"
        : "প্রথমবার চ্যাপ্টারগুলো বসাতে সার্ভারের সংযোগ লাগবে। সংযোগ দেখে আবার চেষ্টা করো।");
    });
    return () => { stop(); stopPlan(); };
  }, [uid, attempt]);

  // মাঝরাত পার হলে বা অ্যাপে ফিরে এলে "আজ" ঠিক রাখে।
  useEffect(() => {
    const tick = () => setToday(dayOf(Date.now()));
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);

  const stats = useMemo(() => subjectStats(topics), [topics]);
  const h = useMemo(() => {
    const t = plan?.timeline ?? [];
    return habit(topics, plan?.studied ?? [], today, t[0]?.d ?? null, (d) => isRest(t, d));
  }, [topics, plan, today]);
  const total = stats.reduce((n, s) => n + s.score, 0);

  const [tab, sub] = hash.replace("#", "").split("/");
  const page = NAV.some((n) => n.id === tab) ? tab : "home";
  const subject = SUBJECTS.find((s) => s.id === sub)?.id ?? "bangla";

  useEffect(() => { window.scrollTo(0, 0); }, [page, subject]);

  const timeline = plan?.timeline ?? [];
  /** রুটিন বদলায়, সাথে ফিরিয়ে নেওয়ার সুযোগ */
  const change = (next: Timeline) => {
    guard(db.setTimeline(uid, next));
    window.location.hash = "home";
  };
  const planActions: PlanActions = {
    start: (day) => change(startOn(day)),
    jump: (n) => change(jumpTo(timeline, today, n)),
    pause: (doneToday) => change(pauseFrom(timeline, doneToday ? today + 1 : today)),
    resume: () => change(resume(timeline, today)),
    study: (n, on) => guard(db.setFinished(uid, n, today, on)),
  };
  const actions: Actions = {
    toggle: (t) => {
      guard(db.setDone(uid, t.id, t.doneAt === null ? Date.now() : null));
    },
    edit: (topic) => setEditing({ topic, isNew: false }),
    add: (s) => {
      const list = stats.find((x) => x.id === s)!.topics;
      const last = list.at(-1);
      setEditing({ isNew: true, topic: { id: db.newId(uid), subject: s, order: (last?.order ?? 0) + 1, no: "", items: [], section: last?.section ?? "", doneAt: null } });
    },
  };

  const planProps: PlanProps = { topics, state: plan, today, plan: planActions, act: actions };

  if (!ready) {
    return (
      <Splash text={problem || "চ্যাপ্টারগুলো আনা হচ্ছে…"}>
        {problem && <Button onClick={() => { setProblem(""); setAttempt(attempt + 1); }}>আবার চেষ্টা করো</Button>}
      </Splash>
    );
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      {/* ডেস্কটপ: বাঁয়ে সাইডবার */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-sidebar px-3 py-5 md:flex">
        <a href="#home" className="mb-8 flex items-center gap-2.5 px-2">
          <Logo />
          <span className="font-semibold tracking-tight">চাকরি প্রস্তুতি</span>
        </a>
        <nav aria-label="মূল মেনু" className="flex flex-col gap-1">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={page === n.id ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                page === n.id && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}>
              <n.icon className="size-4" />
              {n.label}
            </a>
          ))}
        </nav>
        {/* নিচে শুধু নাম; ইমেইল দেখানো হয় না */}
        <a href="#settings" className="mt-auto flex items-center gap-3 rounded-lg border bg-background/60 p-3 transition-colors hover:bg-muted">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
            {user.name ? Array.from(user.name)[0].toUpperCase() : "?"}
          </span>
          <span className="min-w-0">
            <span className={cn("block truncate text-sm font-medium", !user.name && "text-primary")}>{user.name || "তোমার নাম যোগ করো"}</span>
            <SyncBadge sync={sync} />
          </span>
        </a>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* মোবাইল: উপরে হেডার নেই; সেভ বাকি থাকলে বা অফলাইনে শুধু একটা ছোট পিল ভেসে থাকে */}
        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-30 flex justify-center md:hidden">
          <SyncBadge sync={sync} className="rounded-full border bg-background/90 px-3 py-1.5 shadow-sm backdrop-blur" />
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-32 sm:px-6 md:px-8 md:pt-10 md:pb-12">
          {page === "home" && <Home stats={stats} total={total} plan={planProps} />}
          {page === "routine" && <Routine {...planProps} />}
          {page === "subjects" && <Subjects stats={stats} subject={subject} act={actions} />}
          {page === "progress" && <Progress stats={stats} h={h} today={today} rest={(d) => isRest(timeline, d)} />}
          {page === "settings" && (
            <Settings name={user.name} email={user.email} topics={topics} plan={plan ?? { timeline: [], studied: [], finished: [] }} sync={sync}
              onReset={() => { window.location.hash = "home"; }}
              restore={(b) => { guard(db.saveMany(uid, b.topics)); guard(db.restorePlan(uid, b)); }} />
          )}
        </main>

        {/* মোবাইল: নিচে ট্যাব বার */}
        <nav aria-label="মূল মেনু" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={page === n.id ? "page" : undefined}
              className={cn("flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-xs font-medium text-muted-foreground transition-colors [-webkit-tap-highlight-color:transparent] active:scale-95", page === n.id && "text-primary")}>
              <n.icon className="size-5" strokeWidth={page === n.id ? 2.25 : 1.75} />
              {n.label}
            </a>
          ))}
        </nav>
      </div>

      {editing && (
        <TopicDialog
          key={editing.topic.id}
          topic={editing.topic}
          isNew={editing.isNew}
          siblings={stats.find((s) => s.id === editing.topic.subject)!.topics}
          close={() => setEditing(null)}
          save={(t) => guard(db.saveTopic(uid, t))}
          reorder={(list) => guard(db.saveMany(uid, list))}
          remove={(t) => guard(db.removeTopic(uid, t.id))}
        />
      )}
    </div>
  );
}
