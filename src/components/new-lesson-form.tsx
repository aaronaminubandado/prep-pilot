"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function NewLessonForm({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setProgress("Extracting and analysing…");
    try {
      const res = await fetch(`/api/courses/${courseId}/lessons`, {
        method: "POST",
        body: data,
      });
      const json = (await res.json()) as { lessonId?: string; error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Could not create lesson");
        return;
      }
      toast.success("Lesson analysed");
      router.push(`/lessons/${json.lessonId}/analysis`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="border-border bg-card max-w-2xl space-y-4 rounded-[20px] border p-5"
    >
      <div className="space-y-1.5">
        <Label htmlFor="title">Lesson name</Label>
        <Input
          id="title"
          name="title"
          required
          className="bg-sunken rounded-xl"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="objectives">Learning objectives (one per line)</Label>
        <Textarea
          id="objectives"
          name="objectives"
          required
          className="bg-sunken min-h-28 rounded-xl"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="file">PDF upload</Label>
        <Input
          id="file"
          name="file"
          type="file"
          accept="application/pdf"
          className="bg-sunken rounded-xl"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="text">Or paste text</Label>
        <Textarea
          id="text"
          name="text"
          className="bg-sunken min-h-40 rounded-xl"
          placeholder="Paste lesson material if you are not uploading a PDF"
        />
      </div>
      {progress ? (
        <p className="text-muted-foreground text-sm">{progress}</p>
      ) : null}
      <Button type="submit" disabled={busy} className="btn-primary">
        {busy ? "Working…" : "Create and analyse"}
      </Button>
    </form>
  );
}
