"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  HeartHandshakeIcon,
  LightbulbIcon,
  MailIcon,
  MessageCircleWarningIcon,
  RefreshCwIcon,
  SearchXIcon,
  UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { BusyLabel } from "@/components/busy-label";
import { Callout } from "@/components/callout";
import { EmptyState } from "@/components/empty-state";
import { ConceptMasteryChart } from "@/components/insights-charts";
import { ListRow } from "@/components/list-row";
import { Meter } from "@/components/meter";
import { MetricCard } from "@/components/metric-card";
import { MisconceptionList } from "@/components/misconception-list";
import { SectionHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import {
  StatusChip,
  difficultyTone,
  humanize,
  masteryTone,
  readinessTone,
  toneGround,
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

type GroupExerciseResult = {
  group: string;
  recapExercise: string;
  extendExercise: string;
};

/** How many predicted-difficulty objectives show. */
const TOP_PREDICTED = 3;

export function InsightsClient({ view }: { view: InsightsView }) {
  const router = useRouter();
  const [selected, setSelected] = useState<StudentRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [exercisesBusy, setExercisesBusy] = useState(false);
  const [exercises, setExercises] = useState<GroupExerciseResult | null>(null);
  const [exerciseConceptIds, setExerciseConceptIds] = useState<string[]>(() =>
    view.gapGroups[0]
      ? [view.gapGroups[0].conceptId]
      : view.concepts.slice(0, 1).map((c) => c.id),
  );
  const [readinessFilter, setReadinessFilter] =
    useState<ReadinessFilter>("all");
  const [bandFilter, setBandFilter] = useState<BandFilter>("all");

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
    const ids =
      exerciseConceptIds.length > 0
        ? exerciseConceptIds
        : view.concepts.slice(0, 1).map((c) => c.id);
    if (ids.length === 0) {
      toast.error("No prerequisite concepts found to build an exercise");
      return;
    }
    setExercisesBusy(true);
    try {
      const res = await fetch(`/api/lessons/${view.lesson.id}/exercises`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group: "Needs support",
          conceptIds: ids,
        }),
      });
      const json = (await res.json()) as Partial<GroupExerciseResult> & {
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Could not generate exercises");
        return;
      }
      if (json.recapExercise && json.extendExercise) {
        setExercises({
          group: json.group ?? "Needs support",
          recapExercise: json.recapExercise,
          extendExercise: json.extendExercise,
        });
        toast.success("Group exercises ready");
      }
    } finally {
      setExercisesBusy(false);
    }
  }

  const stale =
    view.recommendations &&
    view.participation.answered > view.recommendations.basedOnResponses;

  const needsSupportCount = useMemo(
    () =>
      view.readinessGroups.find((g) => g.group === "needs_support")?.students
        .length ?? 0,
    [view.readinessGroups],
  );

  const riskSortedStudents = useMemo(() => {
    const statsByStudent = new Map<
      string,
      { gaps: number; developing: number; correct: number; total: number }
    >();
    for (const cell of view.mastery) {
      const entry = statsByStudent.get(cell.studentId) ?? {
        gaps: 0,
        developing: 0,
        correct: 0,
        total: 0,
      };
      if (cell.band === "gap") entry.gaps += 1;
      else if (cell.band === "developing") entry.developing += 1;
      entry.correct += cell.correct;
      entry.total += cell.total;
      statsByStudent.set(cell.studentId, entry);
    }

    return [...view.students].sort((a, b) => {
      const sa = statsByStudent.get(a.id);
      const sb = statsByStudent.get(b.id);
      const aGaps = sa?.gaps ?? 0;
      const bGaps = sb?.gaps ?? 0;
      if (bGaps !== aGaps) return bGaps - aGaps;
      const aDev = sa?.developing ?? 0;
      const bDev = sb?.developing ?? 0;
      if (bDev !== aDev) return bDev - aDev;
      const aRate = sa && sa.total > 0 ? sa.correct / sa.total : 1;
      const bRate = sb && sb.total > 0 ? sb.correct / sb.total : 1;
      if (aRate !== bRate) return aRate - bRate;
      return a.name.localeCompare(b.name);
    });
  }, [view.mastery, view.students]);

  const filteredStudents = useMemo(() => {
    let list = riskSortedStudents;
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
    riskSortedStudents,
    view.mastery,
    view.readinessGroups,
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
  const selectedWrongAnswers = useMemo(
    () =>
      selected
        ? (view.studentWrongAnswers ?? []).filter(
            (item) => item.studentId === selected.id,
          )
        : [],
    [selected, view.studentWrongAnswers],
  );

  // The objectives most likely to be hard, highest score first.
  const topPredicted = [...view.predicted]
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_PREDICTED);

  const recommendationsLabel = view.recommendations
    ? stale
      ? "Refresh recommendations"
      : "Regenerate recommendations"
    : "Generate recommendations";

  return (
    <>
      <SectionHeader
        title="Classroom insights"
        description="Where the class stands before you teach, based on live pre-quiz responses."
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
          label="Needs support"
          value={needsSupportCount}
          total={view.students.length}
          caption="below 50% on prerequisites"
          icon={<HeartHandshakeIcon />}
          tone="gap"
        />
        <MetricCard
          label="Check-ins"
          value={view.checkIns.length}
          caption="students to speak to first"
          icon={<MessageCircleWarningIcon />}
          tone="developing"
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
        title="Teaching recommendations"
        description={
          view.recommendations
            ? `Based on ${view.recommendations.basedOnResponses} of ${view.participation.answered} responses`
            : "Suggestions for restructuring the lesson, backed by class evidence"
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
            hint="Generate recommendations once students have submitted the pre-quiz."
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
          title="Prerequisite mastery"
          description="How the class scored on each tested prerequisite"
        >
          {view.conceptStats.length === 0 ? (
            <EmptyState
              title="No concept scores yet"
              hint="Prerequisite mastery appears once students answer the pre-quiz."
            />
          ) : (
            <ConceptMasteryChart stats={view.conceptStats} />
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

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Check-ins"
          description={
            view.participation.missing.length > 0
              ? `Speak to these students first, including ${view.participation.missing.length} not yet submitted`
              : "Speak to these students first"
          }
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
          title="Predicted difficulty"
          description={
            view.predicted.length > topPredicted.length
              ? `Top ${topPredicted.length} of ${view.predicted.length} objectives, by material risk and class prerequisite gaps`
              : "Objectives ranked by material risk and class prerequisite gaps"
          }
          flush={view.predicted.length > 0}
        >
          {view.predicted.length === 0 ? (
            <EmptyState title="No predictions yet" />
          ) : (
            <ul className="divide-border divide-y">
              {topPredicted.map((item) => {
                const taughtIn = item.sections.map((s) => s.title).join(", ");
                return (
                  <li key={item.conceptId}>
                    <ListRow
                      trailing={
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs leading-4 font-medium",
                            toneGround[difficultyTone(item.bucket)],
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              toneSolid[difficultyTone(item.bucket)],
                            )}
                            aria-hidden
                          />
                          <span className="first-letter:uppercase">
                            {item.bucket}
                          </span>
                        </span>
                      }
                    >
                      <p className="text-foreground font-medium">
                        {item.conceptName}
                      </p>
                      {taughtIn ? (
                        <p
                          className="text-muted-foreground truncate text-[13px]"
                          title={`Taught in ${taughtIn}`}
                        >
                          Taught in {taughtIn}
                        </p>
                      ) : null}
                    </ListRow>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="Mastery heatmap"
        description={`${filteredStudents.length} of ${view.students.length} students shown, sorted by most gaps first. Click a student for details.`}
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
              className="filter-pill"
              data-selected={readinessFilter === group.group}
              aria-pressed={readinessFilter === group.group}
              onClick={() => setReadinessFilter(group.group)}
            >
              <span className="inline-block first-letter:uppercase">
                {humanize(group.group)}
              </span>
              <span>· {group.students.length}</span>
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
            <MisconceptionList items={view.misconceptions} />
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel
          title="Not yet learned"
          description={`"I don't know" answers, reported separately from misconceptions`}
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
          description="Generate a warm-up recap and an extension prompt for your class groups"
        >
          {view.concepts.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {view.concepts.map((concept) => {
                const active = exerciseConceptIds.includes(concept.id);
                return (
                  <button
                    key={concept.id}
                    type="button"
                    className="filter-pill"
                    data-selected={active}
                    aria-pressed={active}
                    onClick={() => {
                      setExerciseConceptIds((prev) =>
                        prev.includes(concept.id)
                          ? prev.filter((id) => id !== concept.id)
                          : [...prev, concept.id],
                      );
                    }}
                  >
                    {concept.name}
                  </button>
                );
              })}
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            disabled={exercisesBusy || view.concepts.length === 0}
            onClick={generateExercises}
          >
            <BusyLabel
              busy={exercisesBusy}
              idle={
                exercises
                  ? "Regenerate group exercises"
                  : "Generate group exercises"
              }
              busyText="Generating…"
            />
          </Button>

          {exercises ? (
            <div className="mt-4 space-y-3">
              <div className="border-border bg-sunken rounded-lg border p-3.5">
                <p className="eyebrow">Recap · Needs support</p>
                <p className="text-foreground mt-1 text-sm">
                  {exercises.recapExercise}
                </p>
              </div>
              <div className="border-border bg-sunken rounded-lg border p-3.5">
                <p className="eyebrow">Extension · Ready to extend</p>
                <p className="text-foreground mt-1 text-sm">
                  {exercises.extendExercise}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground mt-3 text-[13px]">
              Select one or more prerequisite concepts above to tailor the
              exercises.
            </p>
          )}
        </Panel>
      </div>

      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <div className="flex items-center gap-3">
              {selected ? <Avatar name={selected.name} size="lg" /> : null}
              <div className="min-w-0">
                <SheetTitle>{selected?.name}</SheetTitle>
                <SheetDescription className="font-mono text-[13px]">
                  {selected?.studentCode}
                </SheetDescription>
                {selected?.email ? (
                  <a
                    href={`mailto:${selected.email}`}
                    className="text-link mt-1 inline-flex items-center gap-1.5 text-xs"
                  >
                    <MailIcon className="size-3.5" aria-hidden />
                    {selected.email}
                  </a>
                ) : null}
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

              {selectedCells.length > 0 ? (
                <div>
                  <p className="eyebrow mb-2">
                    Missed questions &amp; misconceptions
                  </p>
                  {selectedWrongAnswers.length === 0 ? (
                    <p className="text-muted-foreground text-[13px]">
                      {selectedCells.every((c) => c.band === "secure")
                        ? "Answered all pre-quiz questions correctly."
                        : "Specific missed question details will appear as answers are recorded."}
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {selectedWrongAnswers.map((item, idx) => (
                        <li
                          key={`${item.conceptName}-${idx}`}
                          className="border-border bg-sunken rounded-lg border p-3 text-[13px]"
                        >
                          <p className="text-muted-foreground text-xs font-medium">
                            {item.conceptName}
                          </p>
                          <p className="text-foreground mt-1 font-medium">
                            {item.questionPrompt}
                          </p>
                          <p className="text-muted-foreground mt-1.5">
                            {item.selectedText === null
                              ? "Answered: I don't know"
                              : `Chose: ${item.selectedText}`}
                          </p>
                          {item.misconception ? (
                            <p className="text-status-gap-foreground mt-1 font-medium">
                              Misconception: {item.misconception}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
