"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  LightbulbIcon,
  MessageCircleWarningIcon,
  SearchXIcon,
  UserXIcon,
  UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { BusyLabel } from "@/components/busy-label";
import { Callout } from "@/components/callout";
import { EmptyState } from "@/components/empty-state";
import { ListRow } from "@/components/list-row";
import { Meter } from "@/components/meter";
import { MetricCard } from "@/components/metric-card";
import { SectionHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import {
  StatusChip,
  difficultyTone,
  humanize,
  masteryTone,
  readinessTone,
  toneSolid,
} from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { InsightsView, StudentRef } from "@/lib/schemas";
import { cn } from "@/lib/utils";

type ReadinessFilter = "all" | InsightsView["readinessGroups"][number]["group"];
type BandFilter = "all" | "secure" | "developing" | "gap";

const BAND_FILTERS = [
  ["all", "All bands"],
  ["secure", "Secure"],
  ["developing", "Developing"],
  ["gap", "Gap"],
] as const;

const bandCell: Record<"secure" | "developing" | "gap", string> = {
  secure: "bg-status-secure text-status-secure-foreground",
  developing: "bg-status-developing text-status-developing-foreground",
  gap: "bg-status-gap text-status-gap-foreground",
};

export function InsightsClient({ view }: { view: InsightsView }) {
  const router = useRouter();
  const [selected, setSelected] = useState<StudentRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [exercisesBusy, setExercisesBusy] = useState(false);
  const [readinessFilter, setReadinessFilter] =
    useState<ReadinessFilter>("all");
  const [bandFilter, setBandFilter] = useState<BandFilter>("all");
  const [showSecondary, setShowSecondary] = useState(false);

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

  async function generateExercises() {
    setExercisesBusy(true);
    try {
      const res = await fetch(`/api/lessons/${view.lesson.id}/exercises`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group: "Needs support",
          conceptIds: view.concepts.map((c) => c.id).slice(0, 1),
        }),
      });
      const json = (await res.json()) as {
        recapExercise?: string;
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Could not generate exercises");
        return;
      }
      toast.message(json.recapExercise ?? "Exercises ready");
    } finally {
      setExercisesBusy(false);
    }
  }

  const stale =
    view.recommendations &&
    view.participation.answered > view.recommendations.basedOnResponses;

  const filteredStudents = useMemo(() => {
    let list = view.students;
    if (readinessFilter !== "all") {
      const group = view.readinessGroups.find(
        (g) => g.group === readinessFilter,
      );
      const ids = new Set(group?.students.map((s) => s.id) ?? []);
      list = list.filter((s) => ids.has(s.id));
    }
    if (bandFilter !== "all") {
      list = list.filter((student) =>
        view.mastery.some(
          (m) => m.studentId === student.id && m.band === bandFilter,
        ),
      );
    }
    return list;
  }, [
    bandFilter,
    readinessFilter,
    view.mastery,
    view.readinessGroups,
    view.students,
  ]);

  const filtered = readinessFilter !== "all" || bandFilter !== "all";
  const selectedCells = selected
    ? view.mastery.filter((m) => m.studentId === selected.id)
    : [];
  const selectedGroup = selected
    ? view.readinessGroups.find((g) =>
        g.students.some((s) => s.id === selected.id),
      )
    : undefined;
  const selectedCheckIn = selected
    ? view.checkIns.find((c) => c.student.id === selected.id)
    : undefined;

  const recommendationsLabel = view.recommendations
    ? stale
      ? "Refresh recommendations"
      : "Regenerate recommendations"
    : "Generate recommendations";

  return (
    <>
      <SectionHeader
        title="Classroom insights"
        description="What the class knows before you teach. Every band is shown with the counts behind it."
        actions={
          <>
            <Link
              href={`/lessons/${view.lesson.id}/quiz/post`}
              className="btn-secondary"
            >
              Post-quiz
              <ArrowRightIcon className="size-4" aria-hidden />
            </Link>
            <Button
              type="button"
              disabled={busy}
              onClick={generateRecommendations}
            >
              <BusyLabel
                busy={busy}
                idle={recommendationsLabel}
                busyText="Generating…"
              />
            </Button>
          </>
        }
      />

      <div className="metric-grid">
        <MetricCard
          label="Participation"
          value={view.participation.answered}
          total={view.participation.rosterSize}
          caption="answered the pre-quiz"
          icon={<UsersIcon />}
          tone="info"
        />
        <MetricCard
          label="Not submitted"
          value={view.participation.missing.length}
          total={view.participation.rosterSize}
          caption="have not answered yet"
          icon={<UserXIcon />}
          tone="low"
        />
        <MetricCard
          label="Check-ins"
          value={view.checkIns.length}
          caption="students to speak to first"
          icon={<MessageCircleWarningIcon />}
          tone="gap"
        />
        <MetricCard
          label="Misconceptions"
          value={view.misconceptions.length}
          caption="wrong ideas students chose"
          icon={<LightbulbIcon />}
          tone="developing"
        />
      </div>

      <Panel
        id="recommendations"
        title="Recommendations"
        description={
          view.recommendations
            ? `Based on ${view.recommendations.basedOnResponses} of ${view.participation.answered} responses`
            : "Suggestions for restructuring the material, each with its evidence"
        }
      >
        {view.recommendations ? (
          <div className="space-y-4">
            {stale ? (
              <Callout tone="warning" title="More students have answered">
                These recommendations rest on{" "}
                {view.recommendations.basedOnResponses} of{" "}
                {view.participation.answered} responses. Refresh to include the
                rest.
              </Callout>
            ) : null}
            <ol className="divide-border divide-y">
              {view.recommendations.items.map((item, index) => (
                <li
                  key={`${item.target}-${item.action}`}
                  className="flex gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <span
                    className="bg-status-info text-status-info-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="eyebrow">
                      {item.targetKind} · {item.target}
                    </p>
                    <p className="text-foreground mt-1 font-medium">
                      {item.action}
                    </p>
                    <p className="text-muted-foreground mt-1 text-[13px]">
                      Evidence: {item.evidence}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <EmptyState
            icon={<LightbulbIcon />}
            title="No recommendations yet"
            hint="Generate recommendations after enough students have answered."
            action={
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={generateRecommendations}
              >
                <BusyLabel
                  busy={busy}
                  idle="Generate recommendations"
                  busyText="Generating…"
                />
              </Button>
            }
          />
        )}
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Check-ins"
          description="Speak to these students first"
          flush={view.checkIns.length > 0}
        >
          {view.checkIns.length === 0 ? (
            <EmptyState
              title="No check-ins"
              hint="Students with gaps in two or more prerequisites, or who have not answered, appear here."
            />
          ) : (
            <ul className="divide-border max-h-96 divide-y overflow-auto">
              {view.checkIns.map((item) => (
                <li key={`${item.student.id}-${item.reason}`}>
                  <ListRow
                    onClick={() => setSelected(item.student)}
                    leading={<Avatar name={item.student.name} />}
                  >
                    <p className="text-foreground font-medium">
                      {item.student.name}
                    </p>
                    <p className="text-muted-foreground text-[13px] first-letter:uppercase">
                      {humanize(item.reason)}
                      {item.conceptNames.length > 0
                        ? `: ${item.conceptNames.join(", ")}`
                        : ""}
                    </p>
                  </ListRow>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Readiness groups"
          description="Select a group to filter the heatmap"
        >
          {view.readinessGroups.length === 0 ? (
            <EmptyState title="No groups yet" />
          ) : (
            <ul className="space-y-2">
              {view.readinessGroups.map((group) => {
                const active = readinessFilter === group.group;
                return (
                  <li key={group.group}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setReadinessFilter(active ? "all" : group.group)
                      }
                      className={cn(
                        "hover:bg-sunken w-full cursor-pointer rounded-lg border px-3 py-3 text-left transition-colors duration-150",
                        active
                          ? "border-primary bg-brand-wash"
                          : "border-transparent",
                      )}
                    >
                      <Meter
                        label={humanize(group.group)}
                        value={group.students.length}
                        total={view.students.length}
                        unit="who answered"
                        tone={readinessTone(group.group)}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="Mastery heatmap"
        description={`${filteredStudents.length} of ${view.students.length} students shown. Cells are correct answers out of questions asked.`}
        flush
      >
        <div className="border-border flex flex-wrap items-center gap-2 border-b px-4 py-3 sm:px-5">
          <button
            type="button"
            className="filter-pill"
            data-selected={readinessFilter === "all"}
            aria-pressed={readinessFilter === "all"}
            onClick={() => setReadinessFilter("all")}
          >
            All readiness
          </button>
          {view.readinessGroups.map((group) => (
            <button
              key={group.group}
              type="button"
              className="filter-pill first-letter:uppercase"
              data-selected={readinessFilter === group.group}
              aria-pressed={readinessFilter === group.group}
              onClick={() => setReadinessFilter(group.group)}
            >
              {humanize(group.group)} · {group.students.length}
            </button>
          ))}
          <span
            className="bg-border mx-1 hidden h-5 w-px sm:inline-block"
            aria-hidden
          />
          {BAND_FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="filter-pill"
              data-selected={bandFilter === key}
              aria-pressed={bandFilter === key}
              onClick={() => setBandFilter(key)}
            >
              {key !== "all" ? (
                <span
                  className={cn("size-2 rounded-full", toneSolid[key])}
                  aria-hidden
                />
              ) : null}
              {label}
            </button>
          ))}
        </div>

        {filteredStudents.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={<SearchXIcon />}
              title={
                filtered ? "No students match these filters" : "No answers yet"
              }
              hint={
                filtered
                  ? "Clear the readiness or band filter to see the full class."
                  : "The heatmap fills in as students submit the pre-quiz."
              }
              action={
                filtered ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setReadinessFilter("all");
                      setBandFilter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto rounded-b-xl">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="bg-sunken sticky left-0 z-10">
                    Student
                  </th>
                  {view.concepts.map((c) => (
                    <th key={c.id} scope="col" className="min-w-28">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <th
                      scope="row"
                      className="!bg-card sticky left-0 z-10 !py-2 whitespace-nowrap"
                    >
                      <button
                        type="button"
                        className="text-foreground hover:text-primary cursor-pointer rounded-sm text-sm font-medium underline-offset-2 hover:underline"
                        onClick={() => setSelected(student)}
                      >
                        {student.name}
                      </button>
                    </th>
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
                            className="text-muted-foreground"
                          >
                            <span aria-label="No answer">—</span>
                          </td>
                        );
                      }
                      return (
                        <td key={concept.id}>
                          <span
                            className={cn(
                              "inline-block min-w-16 rounded-md px-2 py-1 text-center text-[13px] font-medium whitespace-nowrap tabular-nums",
                              bandCell[cell.band],
                            )}
                            title={`${cell.band}: ${cell.correct} of ${cell.total} correct`}
                          >
                            {cell.correct} of {cell.total}
                            <span className="sr-only">, {cell.band}</span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Gap groups"
          description="Students missing each prerequisite"
        >
          {view.gapGroups.length === 0 ? (
            <EmptyState
              title="No gap groups"
              hint="A prerequisite appears here when students show a gap in it."
            />
          ) : (
            <ul className="space-y-5">
              {view.gapGroups.map((group) => (
                <li key={group.conceptId}>
                  <Meter
                    label={group.conceptName}
                    value={group.students.length}
                    total={view.students.length}
                    unit="who answered"
                    tone="gap"
                  />
                  {group.students.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {group.students.map((student) => (
                        <li key={student.id}>
                          <button
                            type="button"
                            className="bg-secondary text-foreground hover:bg-brand-soft hover:text-brand-press cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150"
                            onClick={() => setSelected(student)}
                          >
                            {student.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Top misconceptions"
          description="Wrong options students chose, most chosen first"
        >
          {view.misconceptions.length === 0 ? (
            <EmptyState
              title="No misconceptions yet"
              hint="They appear once students pick a wrong option."
            />
          ) : (
            <ul className="space-y-5">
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
      </div>

      <div className="flex justify-center">
        <Button
          type="button"
          variant="outline"
          aria-expanded={showSecondary}
          onClick={() => setShowSecondary((v) => !v)}
        >
          {showSecondary ? (
            <ChevronUpIcon aria-hidden />
          ) : (
            <ChevronDownIcon aria-hidden />
          )}
          {showSecondary ? "Hide more detail" : "Show more detail"}
        </Button>
      </div>

      {showSecondary ? (
        <>
          <Panel
            title="Predicted difficulty"
            description="Objectives ranked for this class, with the sections that teach them"
            flush={view.predicted.length > 0}
          >
            {view.predicted.length === 0 ? (
              <EmptyState title="No predictions yet" />
            ) : (
              <ul className="divide-border divide-y">
                {view.predicted.map((item) => (
                  <li key={item.conceptId}>
                    <ListRow
                      trailing={
                        <StatusChip
                          label={item.bucket}
                          count={`score ${item.score.toFixed(2)}`}
                          tone={difficultyTone(item.bucket)}
                        />
                      }
                    >
                      <p className="text-foreground font-medium">
                        {item.conceptName}
                      </p>
                      {item.sections.length > 0 ? (
                        <p className="text-muted-foreground text-[13px]">
                          Taught in{" "}
                          {item.sections.map((s) => s.title).join(", ")}
                        </p>
                      ) : null}
                    </ListRow>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel
              title="Not yet learned"
              description={`"I don't know" answers, reported apart from misconceptions`}
            >
              {view.notYetLearned.length === 0 ? (
                <EmptyState title={`No "I don't know" answers`} />
              ) : (
                <ul className="space-y-5">
                  {view.notYetLearned.map((item) => (
                    <li key={item.conceptId}>
                      <Meter
                        label={item.conceptName}
                        value={item.count}
                        total={item.answered}
                        unit="answers"
                        tone="low"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Group exercises"
              description="A recap for the Needs support group on the first concept"
            >
              <p className="text-muted-foreground text-[13px]">
                Generates a starter recap exercise and shows it as a
                notification.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-3"
                disabled={exercisesBusy}
                onClick={generateExercises}
              >
                <BusyLabel
                  busy={exercisesBusy}
                  idle="Generate group exercises"
                  busyText="Generating…"
                />
              </Button>
            </Panel>
          </div>
        </>
      ) : null}

      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent>
          <SheetHeader>
            <div className="flex items-center gap-3">
              {selected ? <Avatar name={selected.name} size="lg" /> : null}
              <div className="min-w-0">
                <SheetTitle>{selected?.name}</SheetTitle>
                <SheetDescription className="font-mono text-[13px]">
                  {selected?.studentCode}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          {selected ? (
            <div className="space-y-5 p-5">
              {selectedGroup || selectedCheckIn ? (
                <dl className="space-y-2">
                  {selectedGroup ? (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Readiness</dt>
                      <dd className="text-foreground font-medium first-letter:uppercase">
                        {humanize(selectedGroup.group)}
                      </dd>
                    </div>
                  ) : null}
                  {selectedCheckIn ? (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Check-in</dt>
                      <dd className="text-foreground font-medium first-letter:uppercase">
                        {humanize(selectedCheckIn.reason)}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              <div>
                <p className="eyebrow mb-2">Concepts</p>
                {selectedCells.length === 0 ? (
                  <p className="text-muted-foreground text-[13px]">
                    No answers recorded for this student yet.
                  </p>
                ) : (
                  <ul className="divide-border divide-y">
                    {selectedCells.map((cell) => {
                      const concept = view.concepts.find(
                        (c) => c.id === cell.conceptId,
                      );
                      return (
                        <li
                          key={cell.conceptId}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                          <span className="text-foreground font-medium">
                            {concept?.name ?? cell.conceptId}
                          </span>
                          <StatusChip
                            label={cell.band}
                            count={`${cell.correct} of ${cell.total} correct`}
                            tone={masteryTone(cell.band)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
