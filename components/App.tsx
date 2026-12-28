"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BookOpen, CalendarDays, House, ChevronsLeft, ChevronsRight, Settings as SettingsIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { onAuthStateChanged, type User } from "@/lib/auth";
import * as db from "@/lib/db";
import { dayOf, habit, subjectStats } from "@/lib/stats";
import { isRest, jumpTo, pauseFrom, resume, startOn, type Timeline } from "@/lib/timeline";
import { SUBJECTS, type SubjectId, type Topic } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar, Logo, Splash, SyncBadge } from "./common";
import Home from "./Home";
import Login from "./Login";
import Routine, { type PlanActions, type PlanProps } from "./Plan";
import Profile from "./Profile";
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
  { id: "settings", label: "সেটিংস", icon: SettingsIcon },
];

/** তালিকায় নেই, কিন্তু খোলা যায় এমন পেজ */
const HIDDEN = ["profile"];
const SIDEBAR_KEY = "chakri-prostuti.sidebar";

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
  // Shell শুধু ব্রাউজারেই চলে (লগইনের পরে), তাই localStorage সরাসরি পড়া যায়
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const toggleSidebar = useCallback(() => setCollapsed((c) => { localStorage.setItem(SIDEBAR_KEY, c ? "0" : "1"); return !c; }), []);
  // Ctrl+B / ⌘+B দিয়ে সাইডবার খোলা-বন্ধ
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !e.altKey && !e.shiftKey) { e.preventDefault(); toggleSidebar(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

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
  const page = NAV.some((n) => n.id === tab) || HIDDEN.includes(tab) ? tab : tab === "progress" ? "profile" : "home";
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
    <div className={cn("min-h-dvh desk:grid desk:transition-[grid-template-columns] desk:duration-300 desk:ease-out", collapsed ? "desk:grid-cols-[4.5rem_1fr]" : "desk:grid-cols-[15rem_1fr]")}>
      {/* ডেস্কটপ: বাঁয়ে সাইডবার, ভাঁজ করা যায় */}
      <aside data-collapsed={collapsed} className="sticky top-0 hidden h-dvh flex-col overflow-hidden border-r bg-sidebar px-3 py-5 desk:flex">
        <div className={cn("mb-8 flex items-center gap-2", collapsed ? "flex-col" : "justify-between")}>
          <a href="#home" className="flex min-w-0 items-center gap-2.5 px-2" aria-label="চাকরি প্রস্তুতি">
            <Logo />
            {!collapsed && <span className="truncate font-semibold tracking-tight">চাকরি প্রস্তুতি</span>}
          </a>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={toggleSidebar} aria-expanded={!collapsed}
                aria-label={collapsed ? "সাইডবার খোলো" : "সাইডবার ভাঁজ করো"} className="shrink-0 text-muted-foreground">
                {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{collapsed ? "সাইডবার খোলো" : "সাইডবার ভাঁজ করো"} <kbd className="ml-1 opacity-70">Ctrl+B</kbd></TooltipContent>
          </Tooltip>
        </div>
        <nav aria-label="মূল মেনু" className="flex flex-col gap-1">
          {NAV.map((n) => (
            <SideLink key={n.id} href={`#${n.id}`} label={n.label} active={page === n.id} collapsed={collapsed}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium">
              <n.icon className="size-4 shrink-0" />
            </SideLink>
          ))}
        </nav>
        {/* নিচে শুধু নাম; চাপ দিলে প্রোফাইল */}
        <SideLink href="#profile" label={user.name || "তোমার নাম যোগ করো"} active={page === "profile"} collapsed={collapsed}
          className={cn("mt-auto flex items-center gap-3 rounded-lg border bg-background/60", collapsed ? "justify-center p-1.5" : "p-3")}
          labelClassName={cn("truncate text-sm font-medium text-foreground", !user.name && "text-primary")}
          extra={<SyncBadge sync={sync} />}>
          <Avatar name={user.name} />
        </SideLink>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* মোবাইল: উপরে হেডার নেই; সেভ বাকি থাকলে বা অফলাইনে শুধু একটা ছোট পিল ভেসে থাকে */}
        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-30 flex justify-center desk:hidden">
          <SyncBadge sync={sync} className="rounded-full border bg-background/90 px-3 py-1.5 shadow-sm backdrop-blur" />
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-32 sm:px-6 md:px-8 desk:pt-10 desk:pb-12">
          {page === "home" && <Home stats={stats} total={total} plan={planProps} />}
          {page === "routine" && <Routine {...planProps} />}
          {page === "subjects" && <Subjects stats={stats} subject={subject} act={actions} />}
          {page === "profile" && <Profile user={user} stats={stats} total={total} h={h} today={today} rest={(d) => isRest(timeline, d)} plan={plan} />}
          {page === "settings" && (
            <Settings name={user.name} email={user.email} topics={topics} plan={plan ?? { timeline: [], studied: [], finished: [] }} sync={sync}
              onReset={() => { window.location.hash = "home"; }}
              restore={(b) => { guard(db.saveMany(uid, b.topics)); guard(db.restorePlan(uid, b)); }} />
          )}
        </main>

        {/* মোবাইল: নিচে ট্যাব বার */}
        <nav aria-label="মূল মেনু" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur desk:hidden">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={page === n.id ? "page" : undefined}
              className={cn(TAB, page === n.id && "text-primary")}>
              <n.icon className="size-5" strokeWidth={page === n.id ? 2.25 : 1.75} />
              {n.label}
            </a>
          ))}
          {/* শেষে নিজের ছবি: চাপ দিলে প্রোফাইল */}
          <a href="#profile" aria-current={page === "profile" ? "page" : undefined} aria-label={`প্রোফাইল: ${user.name || "নাম যোগ করো"}`}
            className={cn(TAB, page === "profile" && "text-primary")}>
            <Avatar name={user.name} className={cn("size-7 text-xs", page === "profile" && "ring-2 ring-primary ring-offset-2 ring-offset-background")} />
            <span className="max-w-full truncate px-1">{user.name ? user.name.split(" ")[0] : "আমি"}</span>
          </a>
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

const TAB = "flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 py-2 text-xs font-medium text-muted-foreground transition-colors [-webkit-tap-highlight-color:transparent] active:scale-95";

/** সাইডবারের লিংক; ভাঁজ করা থাকলে লেখা লুকায় আর পাশে টুলটিপে দেখায় */
function SideLink({ href, label, active, collapsed, className, labelClassName, extra, children }: {
  href: string; label: string; active: boolean; collapsed: boolean; className?: string; labelClassName?: string; extra?: React.ReactNode; children: React.ReactNode;
}) {
  const link = (
    <a href={href} aria-current={active ? "page" : undefined} aria-label={collapsed ? label : undefined}
      className={cn(className, "text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        collapsed && "justify-center px-0",
        active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground")}>
      {children}
      {!collapsed && (
        <span className="min-w-0">
          <span className={cn("block truncate", labelClassName)}>{label}</span>
          {extra}
        </span>
      )}
    </a>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
