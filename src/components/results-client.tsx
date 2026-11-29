"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CircleCheckIcon,
  NotebookPenIcon,
  RefreshCwIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { BusyLabel } from "@/components/busy-label";
import { Callout } from "@/components/callout";
import { EmptyState } from "@/components/empty-state";
import {
  DifficultyComparisonChart,
  PrePostShiftChart,
} from "@/components/insights-charts";
import { Meter } from "@/components/meter";
import { MetricCard } from "@/components/metric-card";
import { SectionHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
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

  const total = view.comparisons.length;
  const confirmed = view.comparisons.filter(
    (c) => c.verdict === "confirmed",
  ).length;
  const missed = view.comparisons.filter((c) => c.verdict === "missed").length;
  const overestimated = view.comparisons.filter(
    (c) => c.verdict === "overestimated",
  ).length;

  const carryOverHref = useMemo(() => {
    if (!view.notes || view.notes.items.length === 0) return null;
    const summary = view.notes.items
      .map((n) => `• ${n.conceptName}: ${n.change}`)
      .join("\n");
    const params = new URLSearchParams({
      from: view.lesson.title,
      notes: summary,
    });
    return `/courses/${view.lesson.courseId}/lessons/new?${params.toString()}`;
  }, [view.lesson.courseId, view.lesson.title, view.notes]);

  return (
    <>
      <SectionHeader
        title="Post-lesson results"
        description="Compare what looked hard in your material against how students actually performed."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.refresh()}
            >
              <RefreshCwIcon className="size-4" aria-hidden />
              Refresh
            </Button>
            <Button type="button" disabled={busy} onClick={generateNotes}>
              <BusyLabel
                busy={busy}
                idle={
                  view.notes ? "Refresh notes" : "Generate next-lesson notes"
                }
                busyText="Generating…"
              />
            </Button>
          </>
        }
      />

      {view.participation.answered === 0 ? (
        <Callout
          tone="info"
          title="No post-quiz answers yet"
          action={
            <Link
              href={`/lessons/${view.lesson.id}/quiz/post`}
              className="btn-secondary"
            >
              Open post-quiz
            </Link>
          }
        >
          Results appear once students submit the post-quiz.
        </Callout>
      ) : null}

      <div className="metric-grid">
        <MetricCard
          label="Participation"
          value={view.participation.answered}
          total={view.participation.rosterSize}
          caption="answered the post-quiz"
          icon={<UsersIcon />}
          tone="info"
        />
        <MetricCard
          label="Confirmed"
          value={confirmed}
          total={total}
          caption="predictions matched actual"
          icon={<CircleCheckIcon />}
          tone="secure"
        />
        <MetricCard
          label="Missed"
          value={missed}
          total={total}
          caption="harder than predicted"
          icon={<TrendingUpIcon />}
          tone="gap"
        />
        <MetricCard
          label="Overestimated"
          value={overestimated}
          total={total}
          caption="easier than predicted"
          icon={<TrendingDownIcon />}
          tone="developing"
        />
      </div>

      <Panel
        title="Predicted vs actual difficulty"
        description="Per objective: predicted material + class risk vs actual wrong post-quiz answers"
        flush={view.comparisons.length > 0}
      >
        {view.comparisons.length === 0 ? (
          <EmptyState
            title="No comparisons yet"
            hint="Comparisons appear after the post-quiz has responses."
          />
        ) : (
          <div>
            <div className="border-border border-b px-4 py-4 sm:px-5">
              <DifficultyComparisonChart comparisons={view.comparisons} />
            </div>
            <ul className="divide-border divide-y">
              {view.comparisons.map((item) => (
                <li
                  key={item.predicted.conceptId}
                  className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="text-foreground font-medium">
                      {item.predicted.conceptName}
                    </p>
                    <p className="text-muted-foreground text-[13px] tabular-nums">
                      Actual: {item.actual.wrong} of {item.actual.total} answers
                      wrong
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <StatusChip
                      label={`predicted ${item.predicted.bucket}`}
                      count={`score ${item.predicted.score.toFixed(2)}`}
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
          </div>
        )}
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Pre / post change"
          description="How gaps shifted on retested prerequisites"
        >
          {view.prePostChanges.length === 0 ? (
            <EmptyState
              title="No pre/post data yet"
              hint="Prerequisites retested in the post-quiz appear here."
            />
          ) : (
            <div className="space-y-6">
              <PrePostShiftChart changes={view.prePostChanges} />
              <ul className="border-border space-y-5 border-t pt-5">
                {view.prePostChanges.map((item) => {
                  const preRate =
                    item.pre.answered > 0
                      ? Math.round((item.pre.gap / item.pre.answered) * 100)
                      : 0;
                  const postRate =
                    item.post.answered > 0
                      ? Math.round((item.post.gap / item.post.answered) * 100)
                      : 0;
                  const shift = postRate - preRate;
                  return (
                    <li key={item.conceptId}>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-foreground font-medium">
                          {item.conceptName}
                        </p>
                        <StatusChip
                          label={shift <= 0 ? "Gaps reduced" : "Gaps increased"}
                          count={`${item.pre.gap} of ${item.pre.answered} → ${item.post.gap} of ${item.post.answered}`}
                          tone={shift <= 0 ? "secure" : "gap"}
                        />
                      </div>
                      <div className="space-y-2.5">
                        <Meter
                          label={
                            <span className="text-muted-foreground font-normal">
                              Pre-quiz gaps
                            </span>
                          }
                          value={item.pre.gap}
                          total={item.pre.answered}
                          unit="students"
                          tone="low"
                        />
                        <Meter
                          label={
                            <span className="text-muted-foreground font-normal">
                              Post-quiz gaps
                            </span>
                          }
                          value={item.post.gap}
                          total={item.post.answered}
                          unit="students"
                          tone={shift <= 0 ? "secure" : "gap"}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>

        <Panel
          title="Gaps not closed"
          description="Students whose pre-quiz gap is still a gap after the lesson"
          flush={view.unclosedGaps.length > 0}
        >
          {view.unclosedGaps.length === 0 ? (
            <EmptyState
              title="No unclosed gaps"
              hint="Students who still show a gap after the post-quiz appear here."
            />
          ) : (
            <ul className="divide-border max-h-96 divide-y overflow-auto">
              {view.unclosedGaps.map((item) => (
                <li
                  key={`${item.student.id}-${item.reason}`}
                  className="flex items-center gap-3 px-4 py-3 sm:px-5"
                >
                  <Avatar name={item.student.name} />
                  <div className="min-w-0">
                    <p className="text-foreground font-medium">
                      {item.student.name}
                    </p>
                    <p className="text-muted-foreground text-[13px]">
                      {item.conceptNames.join(", ")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="Top misconceptions"
        description="Wrong options students chose on the post-quiz, most chosen first"
      >
        {view.misconceptions.length === 0 ? (
          <EmptyState
            title="No misconceptions yet"
            hint="They appear once students pick a wrong option."
          />
        ) : (
          <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {view.misconceptions.map((item) => (
              <li key={`${item.questionId}-${item.label}`}>
                <Meter
                  label={item.label}
                  value={item.count}
                  total={item.answered}
                  unit="chose this"
                  tone="developing"
                />
                <p className="text-muted-foreground mt-1.5 text-[13px]">
                  {item.conceptName} · {item.questionPrompt}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Next-lesson notes"
        description="What to carry into the following lesson"
        action={
          carryOverHref ? (
            <Link href={carryOverHref} className="btn-secondary">
              Start next lesson with these notes
              <ArrowRightIcon className="size-4" aria-hidden />
            </Link>
          ) : null
        }
      >
        {view.notes ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {view.notes.items.map((note) => (
              <li
                key={note.conceptName}
                className="border-border rounded-lg border p-4"
              >
                <p className="text-foreground font-medium">
                  {note.conceptName}
                </p>
                <p className="eyebrow mt-3">Likely cause</p>
                <p className="text-foreground mt-1">{note.likelyCause}</p>
                <p className="eyebrow mt-3">Change for next time</p>
                <p className="text-muted-foreground mt-1">{note.change}</p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<NotebookPenIcon />}
            title="No notes yet"
            hint="Generate next-lesson notes after the post-quiz."
            action={
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={generateNotes}
              >
                <BusyLabel
                  busy={busy}
                  idle="Generate next-lesson notes"
                  busyText="Generating…"
                />
              </Button>
            }
          />
        )}
      </Panel>
    </>
  );
}
