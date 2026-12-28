"use client";

import { ChevronDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface Choice { value: string; label: string }

/**
 * ড্রপডাউন: মোবাইলে ফোনের নিজস্ব তালিকা (আইফোনের চাকা বা অ্যান্ড্রয়েডের লিস্ট), ডেস্কটপে shadcn-এর মেনু।
 * দুটোই থাকে, স্ক্রিনের মাপ দেখে CSS একটাকে লুকায়; তাই প্রথম রেন্ডারেও লাফালাফি হয় না।
 */
export function ChoiceSelect({ value, onChange, options, label, className, contentClassName }: {
  value: string;
  onChange: (v: string) => void;
  options: Choice[];
  label: string;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      {/* মোবাইল: নেটিভ */}
      <div className="relative desk:hidden">
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
          className="h-11 w-full appearance-none truncate rounded-xl border border-input bg-transparent pr-10 pl-3.5 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30">
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      {/* ডেস্কটপ: shadcn */}
      <div className="hidden desk:block">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger aria-label={label} className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent className={contentClassName}>
            {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
