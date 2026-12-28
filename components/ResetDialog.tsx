"use client";

import { useState } from "react";
import { Download, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currentUser } from "@/lib/auth";
import { resetAll } from "@/lib/db";

const ERR: Record<string, string> = {
  "auth/invalid-credential": "পাসওয়ার্ড মেলেনি। কিছুই মোছা হয়নি।",
  "auth/wrong-password": "পাসওয়ার্ড মেলেনি। কিছুই মোছা হয়নি।",
  "auth/too-many-requests": "অনেকবার ভুল হয়েছে। কিছুক্ষণ পরে আবার করো।",
  "auth/network-request-failed": "রিসেট করতে সার্ভারের সংযোগ লাগবে।",
};

export default function ResetDialog({ close, done, backup }: { close: () => void; done: () => void; backup: () => void }) {
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const user = currentUser();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (!navigator.onLine) return setMsg(ERR["auth/network-request-failed"]);
    setBusy(true);
    setMsg("");
    try {
      // সার্ভার আগে পাসওয়ার্ড মেলায়, মিললে তবেই মোছে।
      await resetAll(user.uid, pass);
      done();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (ERR[code]) {
        setMsg(ERR[code]);
        setPass("");
      } else {
        console.error(err);
        setMsg("রিসেট হয়নি, আগের সব ডেটা আছে। সংযোগ দেখে আবার চেষ্টা করো।");
      }
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && close()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive"><TriangleAlert className="size-5" /></span>
            <DialogTitle>সব রিসেট করবে?</DialogTitle>
            <DialogDescription>সব টিক, তারিখ, এডিট আর রুটিনের হিসাব মুছে যাবে। আর ফেরানো যাবে না।</DialogDescription>
          </DialogHeader>
          <Button type="button" variant="outline" size="sm" onClick={backup}><Download />আগে ব্যাকআপ নামাও</Button>
          <input type="email" autoComplete="username" value={user?.email ?? ""} readOnly hidden />
          <div className="space-y-2">
            <Label htmlFor="rst-pass">নিশ্চিত করতে লগইনের পাসওয়ার্ড দাও</Label>
            <Input id="rst-pass" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} />
          </div>
          {msg && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={close}>বাদ দাও</Button>
            <Button type="submit" disabled={busy || !pass} className="bg-destructive text-white hover:bg-destructive/90">
              {busy && <Loader2 className="animate-spin" />}{busy ? "মোছা হচ্ছে…" : "সব মুছে ফেলো"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
