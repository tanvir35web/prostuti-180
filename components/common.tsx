"use client";

import { useSyncExternalStore } from "react";
import { BookOpenCheck, Check, ChevronDown, Loader2 } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { Sync } from "@/lib/db";
import type { SubjectId } from "@/lib/types";
import { cn } from "@/lib/utils";

/** প্রতিটি বিষয়ের রং; Tailwind পুরো ক্লাসের নাম খোঁজে, তাই এভাবে লেখা */
export const SUBJECT_STYLE: Record<SubjectId, { dot: string; bar: string; soft: string; text: string; ring: string }> = {
  bangla: { dot: "bg-emerald-500", bar: "[&>[data-slot=progress-indicator]]:bg-emerald-500", soft: "bg-emerald-500/10", text: "text-emerald-600 dark:text-emerald-400", ring: "border-emerald-500/60 ring-emerald-500/25" },
  english: { dot: "bg-sky-500", bar: "[&>[data-slot=progress-indicator]]:bg-sky-500", soft: "bg-sky-500/10", text: "text-sky-600 dark:text-sky-400", ring: "border-sky-500/60 ring-sky-500/25" },
  math: { dot: "bg-amber-500", bar: "[&>[data-slot=progress-indicator]]:bg-amber-500", soft: "bg-amber-500/10", text: "text-amber-600 dark:text-amber-400", ring: "border-amber-500/60 ring-amber-500/25" },
  gk: { dot: "bg-rose-500", bar: "[&>[data-slot=progress-indicator]]:bg-rose-500", soft: "bg-rose-500/10", text: "text-rose-600 dark:text-rose-400", ring: "border-rose-500/60 ring-rose-500/25" },
};

export const SubjectDot = ({ id, className }: { id: SubjectId; className?: string }) => (
  <span aria-hidden="true" className={cn("inline-block size-2 shrink-0 rounded-full", SUBJECT_STYLE[id].dot, className)} />
);

/** নামের প্রথম অক্ষরের গোল ছবি */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary", className)}>
      {name ? Array.from(name)[0].toUpperCase() : "?"}
    </span>
  );
}

/** গোল চ্যাপ্টার নম্বর; শেষ হলে ভরাট আর টিক */
export function Bubble({ on, label, size = "md", className }: { on: boolean; label: string; size?: "sm" | "md"; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-on={on}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border font-medium tabular-nums transition-colors",
        size === "sm" ? "size-7 text-[11px]" : "size-9 text-xs",
        on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground",
        className,
      )}
    >
      {on ? <Check className={size === "sm" ? "size-3.5" : "size-4"} strokeWidth={3} /> : label}
    </span>
  );
}

const subNet = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};

export function SyncBadge({ sync, className }: { sync: Sync; className?: string }) {
  const online = useSyncExternalStore(subNet, () => navigator.onLine, () => true);
  // নেট আছে কিন্তু সার্ভারের উত্তর এখনো আসেনি: এটা অফলাইন নয়, সিঙ্ক চলছে।
  const state = sync === "offline" && online ? "saving" : sync;
  // সব ঠিক থাকলে কিছুই দেখায় না; শুধু সেভ বাকি থাকলে বা অফলাইনে জানায়
  if (state === "synced") return null;
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs text-muted-foreground", className)} role="status">
      <span className={cn("size-2 rounded-full", state === "saving" ? "animate-pulse bg-amber-500" : "bg-destructive")} />
      {state === "saving" ? "সেভ হচ্ছে…" : "অফলাইন"}
    </span>
  );
}

export function Splash({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <Logo className="size-12 rounded-xl" />
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          {!children && <Loader2 className="size-4 animate-spin" />}
          {text}
        </p>
        {children}
      </div>
    </main>
  );
}

/** অ্যাপের চিহ্ন: খোলা বই আর টিক (public-এর আইকনেও একই, scripts/icons.mjs) */
export const Logo = ({ className }: { className?: string }) => (
  <span aria-hidden="true" className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm shadow-primary/30", className)}>
    <BookOpenCheck className="size-[58%]" strokeWidth={2.25} />
  </span>
);

/** পেজের শিরোনাম */
export function PageHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </header>
  );
}

/**
 * খোলা-বন্ধ করা যায় এমন অংশ, মসৃণ অ্যানিমেশনসহ (অ্যানিমেশন app/globals.css-এর .fold-*)।
 * title = সবসময় দেখা যায় এমন মাথা; ভেতরের অংশ খুললে দেখায়।
 */
export function Fold({ title, children, defaultOpen, className, triggerClassName, contentClassName, chevron = true }: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  triggerClassName?: string;
  contentClassName?: string;
  chevron?: boolean;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} className={className}>
      <CollapsibleTrigger className={cn("fold-trigger flex w-full items-center justify-between gap-2 text-left outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50", triggerClassName)}>
        {title}
        {chevron && <ChevronDown className="fold-chevron size-4 shrink-0 text-muted-foreground" />}
      </CollapsibleTrigger>
      <CollapsibleContent className="fold-content">
        <div className={cn("fold-inner", contentClassName)}>{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
