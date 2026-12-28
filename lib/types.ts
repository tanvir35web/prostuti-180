export type SubjectId = "bangla" | "english" | "math" | "gk";

export interface Topic {
  id: string;
  subject: SubjectId;
  order: number;
  /** "লেকচার-১" */
  no: string;
  /** চ্যাপ্টারের ভেতরে যা যা আছে */
  items: string[];
  section: string;
  /** শেষ করার সময় (epoch ms), না হলে null */
  doneAt: number | null;
}

export const SUBJECTS: { id: SubjectId; name: string }[] = [
  { id: "bangla", name: "বাংলা" },
  { id: "english", name: "ইংলিশ" },
  { id: "math", name: "গণিত" },
  { id: "gk", name: "সাধারণ জ্ঞান" },
];

/** লেকচার নম্বর কখনো একা দেখানো হয় না, সাথে টপিকের নাম থাকে */
export const fullName = (t: Topic) => (t.items.length ? `${t.no}: ${t.items.join("; ")}` : t.no);
/** ছোট বার্তার জন্য প্রথম টপিক */
export const shortName = (t: Topic) => (t.items.length ? `${t.no}: ${t.items[0]}${t.items.length > 1 ? "…" : ""}` : t.no);

/** প্রতি বিষয়ে নম্বর; ৪ × ২৫ = ১০০ */
export const MARKS = 25;
