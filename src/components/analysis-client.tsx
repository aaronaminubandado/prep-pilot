"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  FileSearchIcon,
  FileTextIcon,
  ListChecksIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { BusyLabel } from "@/components/busy-label";
import { EditDialog } from "@/components/edit-dialog";
import { EmptyState } from "@/components/empty-state";
import { SectionHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import {
  StatusChip,
  humanize,
  severityTone,
  type Tone,
} from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import type { AnalysisView, FindingStatus } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const FINDING_STATUS: Record<FindingStatus, { label: string; tone: Tone }> = {
  open: { label: "Needs review", tone: "info" },
  accepted: { label: "Accepted", tone: "secure" },
  dismissed: { label: "Dismissed", tone: "low" },
};

const toneText: Record<Tone, string> = {
  secure: "text-status-secure-foreground",
  developing: "text-status-developing-foreground",
  gap: "text-status-gap-foreground",
  low: "text-muted-foreground",
  info: "text-status-info-foreground",
};

function pickInitialSectionId(sections: AnalysisView["sections"]): string {
  if (sections.length === 0) return "";
  const sorted = [...sections].sort((a, b) => {
    if (b.risk !== a.risk) return b.risk - a.risk;
    const aOpen = a.findings.filter(
      (f) => f.teacherStatus !== "dismissed",
    ).length;
    const bOpen = b.findings.filter(
      (f) => f.teacherStatus !== "dismissed",
    ).length;
    if (bOpen !== aOpen) return bOpen - aOpen;
    return a.order - b.order;
  });
  return sorted[0]?.id ?? sections[0]?.id ?? "";
}

export function AnalysisClient({ view }: { view: AnalysisView }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(() =>
    pickInitialSectionId(view.sections),
  );
  const [sections, setSections] = useState(view.sections);
  const [ticked, setTicked] = useState(
    () =>
      new Set(
        view.concepts.filter((c) => c.kind === "prerequisite").map((c) => c.id),
      ),
  );
  const [busy, setBusy] = useState(false);
  const [draftBusy, setDraftBusy] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selected = useMemo(
    () => sections.find((s) => s.id === selectedId) ?? sections[0],
    [sections, selectedId],
  );
  const conceptById = useMemo(
    () => new Map(view.concepts.map((c) => [c.id, c])),
    [view.concepts],
  );

  async function updateFinding(
    findingId: string,
    teacherStatus: "accepted" | "dismissed",
  ) {
    const res = await fetch(`/api/findings/${findingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teacherStatus }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      toast.error(json.error ?? "Update failed");
      return;
    }
    setSections((prev) =>
      prev.map((section) => {
        const nextFindings = section.findings.map((f) =>
          f.id === findingId ? { ...f, teacherStatus } : f,
        );
        const nextRisk = nextFindings
          .filter((f) => f.teacherStatus !== "dismissed")
          .reduce((max, f) => Math.max(max, f.severity), 0);
        return {
          ...section,
          risk: nextRisk,
          findings: nextFindings,
        };
      }),
    );
  }

  // Edits return a saved snapshot. Local state holds sections, so apply the
  // text here as well as refreshing. Concept and objective edits reach this
  // screen through `view` on refresh.
  function applySectionEdit(
    sectionId: string,
    saved: Record<string, string | string[]>,
  ) {
    setSections((prev) =>
      prev.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              ...(typeof saved.title === "string"
                ? { title: saved.title }
                : {}),
              ...(typeof saved.text === "string" ? { text: saved.text } : {}),
            }
          : section,
      ),
    );
  }

  function applyFindingEdit(
    findingId: string,
    saved: Record<string, string | string[]>,
  ) {
    setSections((prev) =>
      prev.map((section) => ({
        ...section,
        findings: section.findings.map((f) =>
          f.id === findingId
            ? {
                ...f,
                ...(typeof saved.explanation === "string"
                  ? { explanation: saved.explanation }
                  : {}),
                ...(typeof saved.suggestion === "string"
                  ? { suggestion: saved.suggestion }
                  : {}),
              }
            : f,
        ),
      })),
    );
  }

  function copyDraft(findingId: string, draft: string) {
    void navigator.clipboard.writeText(draft);
    setCopiedId(findingId);
    toast.success("Draft copied");
    setTimeout(() => {
      setCopiedId((current) => (current === findingId ? null : current));
    }, 2000);
  }

  async function draftFinding(findingId: string) {
    setDraftBusy(findingId);
    try {
      const res = await fetch(`/api/findings/${findingId}/draft`, {
        method: "POST",
      });
      const json = (await res.json()) as { draft?: string; error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Draft failed");
        return;
      }
      setSections((prev) =>
        prev.map((section) => ({
          ...section,
          findings: section.findings.map((f) =>
            f.id === findingId ? { ...f, draft: json.draft ?? f.draft } : f,
          ),
        })),
      );
      toast.success("Draft ready");
    } finally {
      setDraftBusy(null);
    }
  }

  async function generatePreQuiz() {
    setBusy(true);
    try {
      const res = await fetch(`/api/lessons/${view.lesson.id}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "pre",
          ...(ticked.size > 0 ? { conceptIds: [...ticked] } : {}),
        }),
      });
      const raw = await res.text();
      let json: { assessmentId?: string; error?: string } = {};
      try {
        json = raw ? (JSON.parse(raw) as typeof json) : {};
      } catch {
        toast.error(
          res.ok
            ? "Could not read quiz response"
            : `Could not generate quiz (${res.status})`,
        );
        return;
      }
      if (!res.ok) {
        toast.error(json.error ?? "Could not generate quiz");
        return;
      }
      toast.success("Pre-quiz generated");
      router.push(`/lessons/${view.lesson.id}/quiz/pre`);
    } finally {
      setBusy(false);
    }
  }

  const prerequisites = view.concepts.filter((c) => c.kind === "prerequisite");
  const openFindings =
    selected?.findings.filter((f) => f.teacherStatus !== "dismissed") ?? [];
  const taughtConcepts =
    selected?.teaches
      .map((id) => conceptById.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c)) ?? [];
  const reliedConcepts =
    selected?.reliesOn
      .map((id) => conceptById.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c)) ?? [];
  const preQuizLocked =
    view.preQuizId !== null && view.lesson.status !== "analysed";

  return (
    <>
      <SectionHeader
        title="Instructional risk indicators"
        description="Review each section's findings, then generate a pre-quiz from the prerequisites you want tested."
        actions={
          <Link
            href={`/lessons/${view.lesson.id}/brief`}
            className="btn-secondary"
          >
            <FileTextIcon className="size-4" aria-hidden />
            Lesson brief
          </Link>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
          <Panel
            title="Sections"
            description="In teaching order"
            flush={sections.length > 0}
          >
            {sections.length === 0 ? (
              <EmptyState
                icon={<FileSearchIcon />}
                title="No sections yet"
                hint="Upload lesson material to extract sections and findings."
              />
            ) : (
              <ul className="divide-border divide-y">
                {sections.map((section, index) => {
                  const open = section.findings.filter(
                    (f) => f.teacherStatus !== "dismissed",
                  ).length;
                  const isSelected = selected?.id === section.id;
                  return (
                    <li key={section.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(section.id)}
                        aria-current={isSelected ? "true" : undefined}
                        data-selected={isSelected ? "true" : undefined}
                        className="list-row !items-start sm:!px-4"
                      >
                        <span
                          className={cn(
                            "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors",
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground",
                          )}
                        >
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-foreground block font-medium">
                            {section.title}
                          </span>
                          {section.risk === 0 ? (
                            <StatusChip
                              className="mt-1.5"
                              label={
                                section.findings.length > 0
                                  ? "All dismissed"
                                  : "No findings"
                              }
                              count="0 open"
                              tone="low"
                            />
                          ) : (
                            <StatusChip
                              className="mt-1.5"
                              label={`Risk ${section.risk} of 3`}
                              count={`${open} open`}
                              tone={severityTone(section.risk as 1 | 2 | 3)}
                            />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title={selected?.title ?? "Findings"}
            action={
              selected ? (
                <EditDialog
                  endpoint={`/api/sections/${selected.id}`}
                  title="Edit section"
                  description="Edit the wording only. Findings stay as they are until you change them."
                  buttonLabel="Edit section title and text"
                  size="lg"
                  onSaved={(saved) => applySectionEdit(selected.id, saved)}
                  fields={[
                    {
                      name: "title",
                      label: "Section title",
                      value: selected.title,
                      maxLength: 160,
                    },
                    {
                      name: "text",
                      label: "Section text",
                      value: selected.text ?? "",
                      multiline: true,
                    },
                  ]}
                />
              ) : undefined
            }
            description={
              selected
                ? `${openFindings.length} of ${selected.findings.length} finding${
                    selected.findings.length === 1 ? "" : "s"
                  } open`
                : undefined
            }
          >
            {selected &&
            (taughtConcepts.length > 0 || reliedConcepts.length > 0) ? (
              <div className="border-border bg-sunken mb-4 flex flex-wrap gap-x-5 gap-y-2 rounded-lg border px-3.5 py-2.5 text-xs">
                {taughtConcepts.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground font-medium">
                      Teaches:
                    </span>
                    {taughtConcepts.map((c) => (
                      <span
                        key={c.id}
                        className="bg-brand-soft text-brand-press inline-flex items-center gap-1 rounded-md py-0.5 pr-0.5 pl-2 font-medium"
                      >
                        {c.name}
                        <EditDialog
                          compact
                          endpoint={`/api/concepts/${c.id}`}
                          title="Edit concept name"
                          description="The new name appears wherever this concept is shown."
                          buttonLabel={`Edit concept ${c.name}`}
                          fields={[
                            {
                              name: "name",
                              label: "Concept name",
                              value: c.name,
                              maxLength: 120,
                            },
                          ]}
                        />
                      </span>
                    ))}
                  </div>
                ) : null}
                {reliedConcepts.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground font-medium">
                      Relies on:
                    </span>
                    {reliedConcepts.map((c) => (
                      <span
                        key={c.id}
                        className="bg-card border-border text-foreground inline-flex items-center gap-1 rounded-md border py-0.5 pr-0.5 pl-2 font-medium"
                      >
                        {c.name}
                        <EditDialog
                          compact
                          endpoint={`/api/concepts/${c.id}`}
                          title="Edit concept name"
                          description="The new name appears wherever this concept is shown."
                          buttonLabel={`Edit concept ${c.name}`}
                          fields={[
                            {
                              name: "name",
                              label: "Concept name",
                              value: c.name,
                              maxLength: 120,
                            },
                          ]}
                        />
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {!selected || selected.findings.length === 0 ? (
              <EmptyState
                icon={<CheckIcon />}
                title="No findings in this section"
                hint="Other sections may still have instructional risk indicators."
              />
            ) : (
              <ul className="space-y-4">
                {selected.findings.map((finding) => {
                  const status = FINDING_STATUS[finding.teacherStatus];
                  const dismissed = finding.teacherStatus === "dismissed";
                  const accepted = finding.teacherStatus === "accepted";
                  return (
                    <li
                      key={finding.id}
                      className={cn(
                        "border-border rounded-lg border",
                        dismissed && "bg-sunken",
                      )}
                    >
                      <div className="p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusChip
                            label={humanize(finding.type)}
                            count={`severity ${finding.severity} of 3`}
                            tone={severityTone(finding.severity as 1 | 2 | 3)}
                          />
                          <div className="flex items-center gap-1">
                            <span
                              className={cn(
                                "text-xs font-medium",
                                toneText[status.tone],
                              )}
                            >
                              {status.label}
                            </span>
                            <EditDialog
                              compact
                              size="lg"
                              endpoint={`/api/findings/${finding.id}`}
                              title="Edit finding"
                              description="Reword why this section is hard and what to change. Accept or dismiss stays separate."
                              buttonLabel="Edit explanation and suggested fix"
                              onSaved={(saved) =>
                                applyFindingEdit(finding.id, saved)
                              }
                              fields={[
                                {
                                  name: "explanation",
                                  label: "Why it is hard",
                                  value: finding.explanation,
                                  multiline: true,
                                  maxLength: 1000,
                                },
                                {
                                  name: "suggestion",
                                  label: "Suggested fix",
                                  value: finding.suggestion,
                                  multiline: true,
                                  maxLength: 1000,
                                },
                              ]}
                            />
                          </div>
                        </div>
                        <p
                          className={cn(
                            "text-foreground mt-3",
                            dismissed && "text-muted-foreground",
                          )}
                        >
                          {finding.explanation}
                        </p>
                        <div className="mt-3">
                          <p className="eyebrow">Suggested fix</p>
                          <p className="text-muted-foreground mt-1">
                            {finding.suggestion}
                          </p>
                        </div>
                        {finding.draft ? (
                          <div className="mt-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="eyebrow">Draft</p>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() =>
                                  copyDraft(finding.id, finding.draft!)
                                }
                              >
                                {copiedId === finding.id ? (
                                  <CheckIcon className="size-3.5" aria-hidden />
                                ) : (
                                  <CopyIcon className="size-3.5" aria-hidden />
                                )}
                                {copiedId === finding.id ? "Copied" : "Copy"}
                              </Button>
                            </div>
                            <pre className="border-border bg-sunken text-foreground mt-1 rounded-lg border p-3 font-sans text-sm whitespace-pre-wrap">
                              {finding.draft}
                            </pre>
                          </div>
                        ) : null}
                      </div>
                      <div className="border-border flex flex-wrap gap-2 border-t px-4 py-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-pressed={accepted}
                          className={cn(
                            accepted &&
                              "bg-status-secure text-status-secure-foreground border-[#b9e0ca]",
                          )}
                          onClick={() => updateFinding(finding.id, "accepted")}
                        >
                          <CheckIcon aria-hidden />
                          {accepted ? "Accepted" : "Accept"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-pressed={dismissed}
                          className={cn(dismissed && "bg-secondary")}
                          onClick={() => updateFinding(finding.id, "dismissed")}
                        >
                          <XIcon aria-hidden />
                          {dismissed ? "Dismissed" : "Dismiss"}
                        </Button>
                        {accepted ? (
                          <Button
                            type="button"
                            size="sm"
                            className="sm:ml-auto"
                            disabled={draftBusy === finding.id}
                            onClick={() => draftFinding(finding.id)}
                          >
                            <BusyLabel
                              busy={draftBusy === finding.id}
                              idle={finding.draft ? "Redraft" : "Draft this"}
                              busyText="Drafting…"
                            />
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {selected?.text ? (
              <details className="border-border mt-4 rounded-lg border">
                <summary className="text-foreground hover:bg-sunken cursor-pointer rounded-lg px-4 py-3 text-[13px] font-medium">
                  Section text
                </summary>
                <p className="border-border text-muted-foreground border-t px-4 py-3 text-[13px] whitespace-pre-wrap">
                  {selected.text}
                </p>
              </details>
            ) : null}
          </Panel>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6">
          <Panel
            title="Prerequisites to test"
            description={`${ticked.size} of ${prerequisites.length} selected`}
          >
            {prerequisites.length === 0 ? (
              <EmptyState
                icon={<ListChecksIcon />}
                title="No prerequisites"
                hint="Concepts appear here after analysis."
                className="mb-4"
              />
            ) : (
              <ul className="-mx-2 mb-4">
                {prerequisites.map((concept) => (
                  <li
                    key={concept.id}
                    className="hover:bg-sunken flex items-start gap-1 rounded-md px-2 py-1"
                  >
                    <label className="flex flex-1 cursor-pointer items-start gap-2.5 py-1">
                      <input
                        type="checkbox"
                        className="accent-primary mt-0.5 size-4 shrink-0"
                        checked={ticked.has(concept.id)}
                        onChange={(e) => {
                          setTicked((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(concept.id);
                            else next.delete(concept.id);
                            return next;
                          });
                        }}
                      />
                      <span className="text-foreground">{concept.name}</span>
                    </label>
                    <EditDialog
                      compact
                      endpoint={`/api/concepts/${concept.id}`}
                      title="Edit concept name"
                      description="The new name appears wherever this concept is shown."
                      buttonLabel={`Edit concept ${concept.name}`}
                      fields={[
                        {
                          name: "name",
                          label: "Concept name",
                          value: concept.name,
                          maxLength: 120,
                        },
                      ]}
                    />
                  </li>
                ))}
              </ul>
            )}
            {preQuizLocked ? (
              <>
                <Link
                  href={`/lessons/${view.lesson.id}/quiz/pre`}
                  className="btn-primary w-full"
                >
                  Open pre-quiz
                  <ArrowRightIcon className="size-4" aria-hidden />
                </Link>
                <p className="field-hint mt-2">
                  The pre-quiz has already been published. Open it to share the
                  link or track submissions.
                </p>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  className="w-full"
                  disabled={busy || ticked.size === 0}
                  onClick={generatePreQuiz}
                >
                  <BusyLabel
                    busy={busy}
                    idle={
                      view.preQuizId
                        ? "Regenerate pre-quiz"
                        : "Generate pre-quiz"
                    }
                    busyText="Generating…"
                  />
                </Button>
                {prerequisites.length > 0 && ticked.size === 0 ? (
                  <p className="field-hint mt-2">
                    Tick at least one prerequisite to generate the quiz.
                  </p>
                ) : null}
                {view.preQuizId ? (
                  <Link
                    href={`/lessons/${view.lesson.id}/quiz/pre`}
                    className="btn-secondary mt-2 w-full"
                  >
                    Open current pre-quiz
                  </Link>
                ) : null}
              </>
            )}
          </Panel>

          <Panel
            title="Learning objectives"
            action={
              <EditDialog
                endpoint={`/api/lessons/${view.lesson.id}`}
                title="Edit learning objectives"
                description="One objective per line. Concepts are not regenerated, so you may need to rerun analysis after a big change."
                buttonLabel="Edit learning objectives"
                size="lg"
                fields={[
                  {
                    name: "objectives",
                    label: "Learning objectives",
                    value: view.objectives.join("\n"),
                    asList: true,
                  },
                ]}
              />
            }
          >
            {view.objectives.length > 0 ? (
              <ul className="text-muted-foreground list-disc space-y-1.5 pl-4 text-[13px]">
                {view.objectives.map((objective) => (
                  <li key={objective}>{objective}</li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-[13px]">
                No learning objectives yet.
              </p>
            )}
          </Panel>

          {view.reviewGuide ? (
            <Panel
              title="Review guide"
              description={`From ${view.reviewGuide.previousLessonTitle}`}
            >
              <ul className="space-y-3">
                {view.reviewGuide.items.map((item) => (
                  <li key={item.conceptName}>
                    <p className="text-foreground font-medium">
                      {item.conceptName}
                    </p>
                    <p className="text-muted-foreground mt-0.5 text-[13px]">
                      {item.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </aside>
      </div>
    </>
  );
}
