"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  StatusChip,
  difficultyTone,
  masteryTone,
  readinessTone,
} from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { InsightsView, StudentRef } from "@/lib/schemas";

export function InsightsClient({ view }: { view: InsightsView }) {
  const router = useRouter();
  const [selected, setSelected] = useState<StudentRef | null>(null);
  const [busy, setBusy] = useState(false);

  async function generateRecommendations() {
    setBusy(true);
    try {
      const res = await fetch(`/api/lessons/${view.lesson.id}/insights`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase: "pre" }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Could not generate recommendations");
        return;
      }
      toast.success("Recommendations ready");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const stale =
    view.recommendations &&
    view.participation.answered > view.recommendations.basedOnResponses;

  return (
    <div className="space-y-5">
      <div className="hero-wash">
        <p className="text-muted-foreground text-[13px]">Classroom insights</p>
        <h2 className="text-[28px] font-semibold">What the class knows</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Participation"
            value={`${view.participation.answered} of ${view.participation.rosterSize}`}
            caption="answered"
          />
          <Metric
            label="Missing"
            value={String(view.participation.missing.length)}
            caption="have not submitted"
          />
          <Metric
            label="Check-ins"
            value={String(view.checkIns.length)}
            caption="speak to first"
          />
          <Metric
            label="Misconceptions"
            value={String(view.misconceptions.length)}
            caption="tracked"
          />
        </div>
      </div>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h3 className="mb-3 font-semibold">Mastery heatmap</h3>
        <div className="overflow-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr>
                <th className="p-2">Student</th>
                {view.concepts.map((c) => (
                  <th key={c.id} className="p-2 font-medium">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.students.map((student) => (
                <tr key={student.id} className="border-border border-t">
                  <td className="p-2">
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      onClick={() => setSelected(student)}
                    >
                      {student.name}
                    </button>
                  </td>
                  {view.concepts.map((concept) => {
                    const cell = view.mastery.find(
                      (m) =>
                        m.studentId === student.id &&
                        m.conceptId === concept.id,
                    );
                    if (!cell) {
                      return (
                        <td
                          key={concept.id}
                          className="text-muted-foreground p-2"
                        >
                          —
                        </td>
                      );
                    }
                    return (
                      <td key={concept.id} className="p-2">
                        <span
                          className={`inline-block rounded-lg px-2 py-1 ${
                            cell.band === "secure"
                              ? "bg-status-secure"
                              : cell.band === "developing"
                                ? "bg-status-developing"
                                : "bg-status-gap"
                          }`}
                        >
                          {cell.correct} of {cell.total}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="border-border bg-card rounded-[20px] border p-5">
          <h3 className="mb-3 font-semibold">Readiness groups</h3>
          <ul className="space-y-2">
            {view.readinessGroups.map((group) => (
              <li key={group.group}>
                <StatusChip
                  label={group.group.replaceAll("_", " ")}
                  count={`${group.students.length} students`}
                  tone={readinessTone(group.group)}
                />
              </li>
            ))}
          </ul>
        </section>
        <section className="border-border bg-card rounded-[20px] border p-5">
          <h3 className="mb-3 font-semibold">Check-ins</h3>
          <ul className="space-y-2 text-sm">
            {view.checkIns.map((item) => (
              <li key={`${item.student.id}-${item.reason}`}>
                <button
                  type="button"
                  className="font-medium hover:underline"
                  onClick={() => setSelected(item.student)}
                >
                  {item.student.name}
                </button>
                <span className="text-muted-foreground">
                  {" "}
                  · {item.reason.replaceAll("_", " ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h3 className="mb-3 font-semibold">Predicted difficulty</h3>
        <ul className="space-y-2">
          {view.predicted.map((item) => (
            <li
              key={item.conceptId}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span>{item.conceptName}</span>
              <StatusChip
                label={item.bucket}
                count={`score ${item.score.toFixed(2)}`}
                tone={difficultyTone(item.bucket)}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h3 className="mb-3 font-semibold">Group exercises</h3>
        <p className="text-muted-foreground mb-2 text-sm">
          Stretch: generate a recap for a gap group and an extend task for Ready
          to extend.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            const res = await fetch(
              `/api/lessons/${view.lesson.id}/exercises`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  group: "Needs support",
                  conceptIds: view.concepts.map((c) => c.id).slice(0, 1),
                }),
              },
            );
            const json = (await res.json()) as {
              recapExercise?: string;
              error?: string;
            };
            if (!res.ok) {
              toast.error(json.error ?? "Could not generate exercises");
              return;
            }
            toast.message(json.recapExercise ?? "Exercises ready");
          }}
        >
          Generate group exercises
        </Button>
      </section>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Recommendations</h3>
          <Button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={generateRecommendations}
          >
            {view.recommendations
              ? stale
                ? "Refresh"
                : "Regenerate"
              : "Generate recommendations"}
          </Button>
        </div>
        {view.recommendations ? (
          <ul className="space-y-3">
            {view.recommendations.items.map((item) => (
              <li key={`${item.target}-${item.action}`} className="text-sm">
                <p className="font-medium">
                  {item.targetKind}: {item.target}
                </p>
                <p>{item.action}</p>
                <p className="text-muted-foreground">{item.evidence}</p>
              </li>
            ))}
            <p className="text-muted-foreground text-[13px]">
              Based on {view.recommendations.basedOnResponses} of{" "}
              {view.participation.answered} responses
            </p>
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">
            Generate recommendations after enough students have answered.
          </p>
        )}
      </section>

      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent className="rounded-l-[20px]">
          <SheetHeader>
            <SheetTitle>{selected?.name}</SheetTitle>
          </SheetHeader>
          {selected ? (
            <div className="mt-4 space-y-3 text-sm">
              <p className="text-muted-foreground font-mono">
                {selected.studentCode}
              </p>
              <ul className="space-y-2">
                {view.mastery
                  .filter((m) => m.studentId === selected.id)
                  .map((cell) => {
                    const concept = view.concepts.find(
                      (c) => c.id === cell.conceptId,
                    );
                    return (
                      <li key={cell.conceptId}>
                        <StatusChip
                          label={concept?.name ?? cell.conceptId}
                          count={`${cell.correct} of ${cell.total} correct`}
                          tone={masteryTone(cell.band)}
                        />
                      </li>
                    );
                  })}
              </ul>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Metric({
  label,
  value,
  caption,
}: {
  label: string;
  value: string;
  caption: string;
}) {
  return (
    <div className="border-border bg-card rounded-2xl border px-[18px] py-4">
      <p className="text-muted-foreground text-[13px]">{label}</p>
      <p className="text-[30px] font-semibold">{value}</p>
      <p className="text-muted-foreground text-xs">{caption}</p>
    </div>
  );
}
