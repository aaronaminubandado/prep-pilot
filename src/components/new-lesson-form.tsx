"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CloudUploadIcon, FileTextIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { BusyLabel } from "@/components/busy-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function NewLessonForm({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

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
    <form onSubmit={onSubmit} className="panel" aria-busy={busy}>
      <div className="space-y-5 p-4 sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor="title">Lesson name</Label>
          <Input
            id="title"
            name="title"
            placeholder="e.g. Loops and iteration"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="objectives">Learning objectives</Label>
          <Textarea
            id="objectives"
            name="objectives"
            required
            className="min-h-28"
            aria-describedby="objectives-hint"
          />
          <p id="objectives-hint" className="field-hint">
            One per line.
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm leading-none font-medium">Material</legend>
          <label className="drop-zone" htmlFor="file">
            <span
              className="bg-card border-border text-muted-foreground mb-2 inline-flex size-10 items-center justify-center rounded-lg border"
              aria-hidden
            >
              {fileName ? (
                <FileTextIcon className="size-5" />
              ) : (
                <CloudUploadIcon className="size-5" />
              )}
            </span>
            <span className="text-foreground text-sm font-medium break-all">
              {fileName ?? "Choose a PDF"}
            </span>
            <span className="text-muted-foreground mt-1 text-[13px]">
              {fileName
                ? "Click to choose a different file"
                : "PDF only. Optional if you paste text below."}
            </span>
            <Input
              id="file"
              name="file"
              type="file"
              accept="application/pdf"
              className="sr-only"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            />
          </label>

          <div className="flex items-center gap-3" aria-hidden>
            <span className="bg-border h-px flex-1" />
            <span className="text-muted-foreground text-xs">or</span>
            <span className="bg-border h-px flex-1" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="text">Paste text</Label>
            <Textarea
              id="text"
              name="text"
              className="min-h-40"
              placeholder="Paste the lesson material if you are not uploading a PDF"
            />
          </div>
        </fieldset>
      </div>

      <div className="border-border bg-sunken flex flex-col-reverse gap-3 rounded-b-xl border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p
          className="text-muted-foreground flex min-h-5 items-center gap-2 text-[13px]"
          role="status"
        >
          {progress ? (
            <>
              <Loader2Icon className="size-4 animate-spin" aria-hidden />
              {progress} This can take a minute or two.
            </>
          ) : null}
        </p>
        <div className="flex gap-2">
          <Link
            href={`/courses/${courseId}`}
            className="btn-secondary flex-1 sm:flex-none"
            aria-disabled={busy}
          >
            Cancel
          </Link>
          <Button type="submit" disabled={busy} className="flex-1 sm:flex-none">
            <BusyLabel
              busy={busy}
              idle="Create and analyse"
              busyText="Working…"
            />
          </Button>
        </div>
      </div>
    </form>
  );
}
