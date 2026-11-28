"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  StatusChip,
  difficultyTone,
  verdictTone,
} from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import type { ResultsView } from "@/lib/schemas";

export function ResultsClient({ view }: { view: ResultsView }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function generateNotes() {
    setBusy(true);
    try {
      const res = await fetch(`/api/lessons/${view.lesson.id}/insights`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase: "post" }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Could not generate notes");
        return;
      }
      toast.success("Next-lesson notes ready");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="hero-wash">
        <p className="text-muted-foreground text-[13px]">Post-lesson results</p>
        <h2 className="text-[28px] font-semibold">Predicted vs actual</h2>
        <p className="text-muted-foreground mt-2 text-sm">
          {view.participation.answered} of {view.participation.rosterSize}{" "}
          answered the post-quiz
        </p>
      </div>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h3 className="mb-3 font-semibold">Difficulty comparisons</h3>
        <ul className="space-y-3">
          {view.comparisons.map((item) => (
            <li
              key={item.predicted.conceptId}
              className="border-border flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-0"
            >
              <div>
                <p className="font-medium">{item.predicted.conceptName}</p>
                <p className="text-muted-foreground text-[13px]">
                  Actual wrong {item.actual.wrong} of {item.actual.total}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusChip
                  label={`predicted ${item.predicted.bucket}`}
                  count={item.predicted.score.toFixed(2)}
                  tone={difficultyTone(item.predicted.bucket)}
                />
                <StatusChip
                  label={item.verdict}
                  count={`actual ${item.actual.bucket}`}
                  tone={verdictTone(item.verdict)}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h3 className="mb-3 font-semibold">Pre / post change</h3>
        <ul className="space-y-2 text-sm">
          {view.prePostChanges.map((item) => (
            <li key={item.conceptId}>
              <p className="font-medium">{item.conceptName}</p>
              <p className="text-muted-foreground">
                Pre gaps {item.pre.gap} of {item.pre.answered} · Post gaps{" "}
                {item.post.gap} of {item.post.answered}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h3 className="mb-3 font-semibold">Gaps not closed</h3>
        <ul className="space-y-1 text-sm">
          {view.unclosedGaps.map((item) => (
            <li key={`${item.student.id}-${item.reason}`}>
              {item.student.name} · {item.conceptNames.join(", ")}
            </li>
          ))}
        </ul>
      </section>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-semibold">Next-lesson notes</h3>
          <Button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={generateNotes}
          >
            {view.notes ? "Refresh notes" : "Generate next-lesson notes"}
          </Button>
        </div>
        {view.notes ? (
          <ul className="space-y-3 text-sm">
            {view.notes.items.map((note) => (
              <li key={note.conceptName}>
                <p className="font-medium">{note.conceptName}</p>
                <p>{note.likelyCause}</p>
                <p className="text-muted-foreground">{note.change}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">
            Generate notes after the post-quiz.
          </p>
        )}
      </section>
    </div>
  );
}
