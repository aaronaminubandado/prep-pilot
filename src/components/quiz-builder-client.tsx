"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRightIcon,
  CheckIcon,
  ClipboardListIcon,
  CopyIcon,
  EyeIcon,
  LockIcon,
  MailIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { BusyLabel } from "@/components/busy-label";
import { EmptyState } from "@/components/empty-state";
import { Meter } from "@/components/meter";
import { SectionHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { StatusChip, type Tone } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  AssessmentStatus,
  QuizBuilderView,
  StudentRef,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<AssessmentStatus, Tone> = {
  draft: "low",
  open: "secure",
  closed: "low",
};

const OPTION_KEYS = "ABCDEFGH";

function KindSwitch({
  lessonId,
  kind,
}: {
  lessonId: string;
  kind: QuizBuilderView["kind"];
}) {
  return (
    <nav aria-label="Quiz" className="flex gap-2">
      {(["pre", "post"] as const).map((k) => (
        <Link
          key={k}
          href={`/lessons/${lessonId}/quiz/${k}`}
          className="filter-pill"
          data-selected={kind === k}
          aria-current={kind === k ? "page" : undefined}
        >
          {k === "pre" ? "Pre-quiz" : "Post-quiz"}
        </Link>
      ))}
    </nav>
  );
}

function StudentList({
  students,
  empty,
}: {
  students: StudentRef[];
  empty: string;
}) {
  if (students.length === 0) {
    return <p className="text-muted-foreground text-[13px]">{empty}</p>;
  }
  return (
    <ul className="space-y-2">
      {students.map((s) => (
        <li key={s.id} className="flex items-center gap-2.5">
          <Avatar name={s.name} size="sm" />
          <span className="text-foreground min-w-0 truncate">{s.name}</span>
        </li>
      ))}
    </ul>
  );
}

export function QuizBuilderClient({ view }: { view: QuizBuilderView }) {
  const router = useRouter();
  const [questions, setQuestions] = useState(view.assessment?.questions ?? []);
  const [status, setStatus] = useState(view.assessment?.status ?? "draft");
  const [busy, setBusy] = useState<
    "save" | "publish" | "close" | "send" | "generate" | null
  >(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const assessmentId = view.assessment?.id;
  const kindLabel = view.kind === "pre" ? "Pre-quiz" : "Post-quiz";

  function updatePrompt(index: number, prompt: string) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, prompt } : q)),
    );
  }

  function setCorrectOption(qIndex: number, nextCorrect: number) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        return {
          ...q,
          correctIndex: nextCorrect,
          options: q.options.map((opt, oIndex) => {
            if (oIndex === nextCorrect) {
              return { ...opt, misconception: null, explanation: null };
            }
            return {
              ...opt,
              misconception: opt.misconception ?? "",
              explanation: opt.explanation ?? "",
            };
          }),
        };
      }),
    );
  }

  function updateOptionField(
    qIndex: number,
    oIndex: number,
    field: "text" | "misconception" | "explanation",
    value: string,
  ) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        return {
          ...q,
          options: q.options.map((opt, idx) =>
            idx === oIndex ? { ...opt, [field]: value } : opt,
          ),
        };
      }),
    );
  }

  async function save(nextStatus?: "open" | "closed") {
    if (!assessmentId) return;
    if (status === "draft" && questions.length === 0) {
      toast.error("Keep at least one question before saving or publishing");
      return;
    }
    if (
      status === "draft" &&
      questions.some(
        (q) => !q.prompt.trim() || q.options.some((opt) => !opt.text.trim()),
      )
    ) {
      toast.error("Every question prompt and answer option must have text");
      return;
    }

    setBusy(
      nextStatus === "open"
        ? "publish"
        : nextStatus === "closed"
          ? "close"
          : "save",
    );
    try {
      const payload: {
        questions?: {
          id: string;
          prompt: string;
          options: (typeof questions)[number]["options"];
          correctIndex: number;
        }[];
        status?: "open" | "closed";
      } = {};
      if (questions.length > 0 && status === "draft") {
        payload.questions = questions.map((q) => ({
          id: q.id,
          prompt: q.prompt.trim(),
          options: q.options.map((opt, oIndex) =>
            oIndex === q.correctIndex
              ? {
                  text: opt.text.trim(),
                  misconception: null,
                  explanation: null,
                }
              : {
                  text: opt.text.trim(),
                  misconception: opt.misconception?.trim() || null,
                  explanation: opt.explanation?.trim() || null,
                },
          ),
          correctIndex: q.correctIndex,
        }));
      }
      if (nextStatus) payload.status = nextStatus;

      const res = await fetch(`/api/assessments/${assessmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const raw = await res.text();
      let json: { status?: string; error?: string } = {};
      try {
        json = raw ? (JSON.parse(raw) as typeof json) : {};
      } catch {
        toast.error(`Save failed (${res.status})`);
        return;
      }
      if (!res.ok) {
        toast.error(json.error ?? "Save failed");
        if (res.status === 409) router.refresh();
        return;
      }
      if (json.status) setStatus(json.status as typeof status);
      if (nextStatus === "closed") {
        setCloseOpen(false);
        toast.success(`${kindLabel} closed`);
      } else {
        toast.success(nextStatus === "open" ? "Published" : "Saved");
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    if (!assessmentId) return;
    setBusy("send");
    try {
      const res = await fetch(`/api/assessments/${assessmentId}/send`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        sent?: number;
        mode?: string;
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Send failed");
        return;
      }
      toast.success(
        json.mode === "logged"
          ? `Logged ${json.sent} emails (no SMTP)`
          : `Sent ${json.sent} emails`,
      );
    } finally {
      setBusy(null);
    }
  }

  /** The post-quiz has no other entry point, so it is generated from here. */
  async function generatePostQuiz() {
    setBusy("generate");
    try {
      const res = await fetch(`/api/lessons/${view.lesson.id}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "post" }),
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
      toast.success("Post-quiz generated");
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  function copyLink() {
    if (!view.quizUrl) return;
    void navigator.clipboard.writeText(view.quizUrl);
    toast.success("Link copied");
  }

  if (!view.assessment) {
    return (
      <>
        <KindSwitch lessonId={view.lesson.id} kind={view.kind} />
        <EmptyState
          icon={<ClipboardListIcon />}
          title={`No ${kindLabel.toLowerCase()} yet`}
          hint={
            view.kind === "pre"
              ? "Generate it from the analysis step, then come back here to edit and publish."
              : "Generate the post-quiz once you have taught the lesson, then edit and publish it here."
          }
          action={
            view.kind === "pre" ? (
              <Link
                href={`/lessons/${view.lesson.id}/analysis`}
                className="btn-primary"
              >
                Go to analysis
              </Link>
            ) : (
              <Button
                type="button"
                disabled={busy !== null}
                onClick={generatePostQuiz}
              >
                <BusyLabel
                  busy={busy === "generate"}
                  idle="Generate post-quiz"
                  busyText="Generating…"
                />
              </Button>
            )
          }
        />
      </>
    );
  }

  const rosterSize = view.submitted.length + view.notSubmitted.length;
  const previewQuestion =
    previewIndex !== null ? questions[previewIndex] : undefined;

  return (
    <>
      <KindSwitch lessonId={view.lesson.id} kind={view.kind} />

      <SectionHeader
        title={`${kindLabel} builder`}
        description={
          status === "draft"
            ? "Review and edit questions, answer keys, and student explanations before publishing."
            : status === "open"
              ? "This quiz is open to students. Close it when responses are in."
              : "This quiz is closed. No new submissions are accepted."
        }
        actions={
          <>
            <StatusChip
              label={status}
              count={`${questions.length} question${
                questions.length === 1 ? "" : "s"
              }`}
              tone={STATUS_TONE[status]}
            />
            {status === "draft" ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy !== null || questions.length === 0}
                  onClick={() => setPreviewIndex(0)}
                >
                  <EyeIcon aria-hidden />
                  Preview as student
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy !== null || questions.length === 0}
                  onClick={() => save()}
                >
                  <BusyLabel
                    busy={busy === "save"}
                    idle="Save edits"
                    busyText="Saving…"
                  />
                </Button>
                <Button
                  type="button"
                  disabled={busy !== null || questions.length === 0}
                  onClick={() => save("open")}
                >
                  <BusyLabel
                    busy={busy === "publish"}
                    idle="Publish"
                    busyText="Publishing…"
                  />
                </Button>
              </>
            ) : status === "open" ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy !== null}
                onClick={() => setCloseOpen(true)}
              >
                <LockIcon aria-hidden />
                Close quiz
              </Button>
            ) : (
              <Link
                href={
                  view.kind === "pre"
                    ? `/lessons/${view.lesson.id}/insights`
                    : `/lessons/${view.lesson.id}/results`
                }
                className="btn-primary"
              >
                {view.kind === "pre" ? "View insights" : "View results"}
                <ArrowRightIcon aria-hidden />
              </Link>
            )}
          </>
        }
      />

      <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close {kindLabel.toLowerCase()}?</DialogTitle>
            <DialogDescription>
              {view.submitted.length} of {rosterSize} students have submitted.{" "}
              {view.notSubmitted.length > 0
                ? `${view.notSubmitted.length} have not submitted yet. `
                : ""}
              Closing stops new submissions and marks this step complete.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy !== null}
              onClick={() => setCloseOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy !== null}
              onClick={() => save("closed")}
            >
              <BusyLabel
                busy={busy === "close"}
                idle="Close quiz"
                busyText="Closing…"
              />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={previewQuestion !== undefined}
        onOpenChange={(open) => {
          if (!open) setPreviewIndex(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Student view preview{" "}
              {previewIndex !== null
                ? `(${previewIndex + 1} of ${questions.length})`
                : ""}
            </DialogTitle>
            <DialogDescription>
              Answer keys, misconceptions, and explanations are hidden while
              students answer.
            </DialogDescription>
          </DialogHeader>
          {previewQuestion ? (
            <div className="space-y-4">
              <p className="text-foreground text-base font-semibold">
                {previewQuestion.prompt}
              </p>
              <ul className="space-y-2">
                {previewQuestion.options.map((opt, idx) => (
                  <li
                    key={idx}
                    className="border-border bg-card flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm"
                  >
                    <span className="choice-key" aria-hidden>
                      {OPTION_KEYS[idx] ?? idx + 1}
                    </span>
                    <span className="text-foreground">{opt.text}</span>
                  </li>
                ))}
                <li className="border-border bg-sunken flex items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-sm">
                  <span className="choice-key" aria-hidden>
                    ?
                  </span>
                  <span className="text-muted-foreground">
                    I don&apos;t know
                  </span>
                </li>
              </ul>
            </div>
          ) : null}
          <DialogFooter className="sm:justify-between">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={previewIndex === null || previewIndex <= 0}
                onClick={() =>
                  setPreviewIndex((i) => (i !== null ? Math.max(0, i - 1) : 0))
                }
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  previewIndex === null || previewIndex >= questions.length - 1
                }
                onClick={() =>
                  setPreviewIndex((i) =>
                    i !== null ? Math.min(questions.length - 1, i + 1) : 0,
                  )
                }
              >
                Next
              </Button>
            </div>
            <Button type="button" onClick={() => setPreviewIndex(null)}>
              Close preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {status !== "draft" ? (
        <Panel
          title="Student link"
          description={
            status === "open"
              ? "Students open this link and enter their student ID."
              : "Submissions are closed for this link."
          }
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="border-border bg-sunken text-foreground min-w-0 flex-1 rounded-lg border px-3 py-2.5 font-mono text-[13px] break-all">
              {view.quizUrl ?? "The link appears once the quiz is published."}
            </p>
            {status === "open" ? (
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 sm:flex-none"
                  disabled={!view.quizUrl}
                  onClick={copyLink}
                >
                  <CopyIcon aria-hidden />
                  Copy link
                </Button>
                <Button
                  type="button"
                  className="flex-1 sm:flex-none"
                  disabled={busy !== null}
                  onClick={send}
                >
                  {busy === "send" ? null : <MailIcon aria-hidden />}
                  <BusyLabel
                    busy={busy === "send"}
                    idle="Email link to class"
                    busyText="Sending…"
                  />
                </Button>
              </div>
            ) : null}
          </div>
        </Panel>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {questions.length === 0 ? (
          <EmptyState
            icon={<ClipboardListIcon />}
            title="No questions left"
            hint="Restore the saved questions or discard your unsaved deletions."
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuestions(view.assessment?.questions ?? [])}
              >
                <RotateCcwIcon className="size-4" aria-hidden />
                Restore saved questions
              </Button>
            }
          />
        ) : (
          <ol className="space-y-4">
            {questions.map((question, index) => (
              <li key={question.id}>
                <Panel
                  title={`Question ${index + 1}`}
                  description={question.conceptName}
                  action={
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setPreviewIndex(index)}
                      >
                        <EyeIcon aria-hidden />
                        Preview
                      </Button>
                      {status === "draft" ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.filter((_, i) => i !== index),
                            )
                          }
                        >
                          <Trash2Icon aria-hidden />
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  }
                >
                  {status === "draft" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor={`prompt-${question.id}`}>Prompt</Label>
                      <Input
                        id={`prompt-${question.id}`}
                        value={question.prompt}
                        onChange={(e) => updatePrompt(index, e.target.value)}
                      />
                    </div>
                  ) : (
                    <p className="text-foreground text-[15px] font-medium">
                      {question.prompt}
                    </p>
                  )}

                  <ul className="mt-4 space-y-2.5">
                    {question.options.map((option, optionIndex) => {
                      const correct = optionIndex === question.correctIndex;
                      const keyLabel =
                        OPTION_KEYS[optionIndex] ?? String(optionIndex + 1);
                      return (
                        <li
                          key={`${question.id}-${optionIndex}`}
                          className={cn(
                            "rounded-lg border px-3 py-2.5",
                            correct
                              ? "bg-status-secure border-[#b9e0ca]"
                              : "border-border",
                          )}
                        >
                          <div className="flex items-start gap-3">
                            {status === "draft" ? (
                              <button
                                type="button"
                                aria-label={`Mark option ${keyLabel} as correct answer`}
                                aria-pressed={correct}
                                onClick={() =>
                                  setCorrectOption(index, optionIndex)
                                }
                                title={
                                  correct
                                    ? "Correct answer"
                                    : "Click to mark as correct answer"
                                }
                                className={cn(
                                  "mt-0.5 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-xs font-semibold transition-colors",
                                  correct
                                    ? "bg-status-secure-solid text-white"
                                    : "bg-secondary text-muted-foreground hover:bg-brand-soft hover:text-brand-press",
                                )}
                              >
                                {correct ? (
                                  <CheckIcon className="size-3.5" />
                                ) : (
                                  keyLabel
                                )}
                              </button>
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                                  correct
                                    ? "bg-status-secure-solid text-white"
                                    : "bg-secondary text-muted-foreground",
                                )}
                                aria-hidden
                              >
                                {correct ? (
                                  <CheckIcon className="size-3.5" />
                                ) : (
                                  keyLabel
                                )}
                              </span>
                            )}

                            <div className="min-w-0 flex-1 space-y-2">
                              {status === "draft" ? (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-2">
                                    <Input
                                      aria-label={`Question ${index + 1} option ${keyLabel}`}
                                      value={option.text}
                                      onChange={(e) =>
                                        updateOptionField(
                                          index,
                                          optionIndex,
                                          "text",
                                          e.target.value,
                                        )
                                      }
                                      className="bg-card h-8"
                                    />
                                    {correct ? (
                                      <span className="text-status-secure-foreground shrink-0 text-xs font-medium">
                                        Correct answer
                                      </span>
                                    ) : null}
                                  </div>
                                  {!correct ? (
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <div>
                                        <Label
                                          htmlFor={`misc-${question.id}-${optionIndex}`}
                                          className="text-muted-foreground text-[11px]"
                                        >
                                          Misconception tag
                                        </Label>
                                        <Input
                                          id={`misc-${question.id}-${optionIndex}`}
                                          value={option.misconception ?? ""}
                                          placeholder="Short label for this wrong idea"
                                          onChange={(e) =>
                                            updateOptionField(
                                              index,
                                              optionIndex,
                                              "misconception",
                                              e.target.value,
                                            )
                                          }
                                          className="bg-card mt-0.5 h-8 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <Label
                                          htmlFor={`expl-${question.id}-${optionIndex}`}
                                          className="text-muted-foreground text-[11px]"
                                        >
                                          Students see
                                        </Label>
                                        <Input
                                          id={`expl-${question.id}-${optionIndex}`}
                                          value={option.explanation ?? ""}
                                          placeholder="One-line feedback shown if chosen"
                                          onChange={(e) =>
                                            updateOptionField(
                                              index,
                                              optionIndex,
                                              "explanation",
                                              e.target.value,
                                            )
                                          }
                                          className="bg-card mt-0.5 h-8 text-xs"
                                        />
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              ) : (
                                <>
                                  <p className="text-foreground">
                                    {option.text}
                                    {correct ? (
                                      <span className="text-status-secure-foreground ml-2 text-xs font-medium">
                                        Correct answer
                                      </span>
                                    ) : null}
                                  </p>
                                  {option.misconception ? (
                                    <p className="text-muted-foreground mt-1 text-[13px]">
                                      <span className="text-foreground font-medium">
                                        Misconception:
                                      </span>{" "}
                                      {option.misconception}
                                    </p>
                                  ) : null}
                                  {option.explanation ? (
                                    <p className="text-muted-foreground mt-0.5 text-[13px]">
                                      <span className="text-foreground font-medium">
                                        Students see:
                                      </span>{" "}
                                      {option.explanation}
                                    </p>
                                  ) : null}
                                </>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              </li>
            ))}
          </ol>
        )}

        <aside className="lg:sticky lg:top-6">
          <Panel
            title="Submissions"
            description={
              status === "draft"
                ? "Tracking starts once published"
                : `${view.submitted.length} of ${rosterSize} submitted`
            }
            action={
              status !== "draft" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => router.refresh()}
                >
                  <RefreshCwIcon className="size-3.5" aria-hidden />
                  Refresh
                </Button>
              ) : null
            }
          >
            <Meter
              label="Submitted"
              value={view.submitted.length}
              total={rosterSize}
              unit="students"
              tone="secure"
            />
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <p className="eyebrow mb-2">
                  Not submitted · {view.notSubmitted.length}
                </p>
                <StudentList
                  students={view.notSubmitted}
                  empty={
                    rosterSize === 0
                      ? "No students on the roster yet."
                      : "Everyone has answered."
                  }
                />
              </div>
              <div>
                <p className="eyebrow mb-2">
                  Submitted · {view.submitted.length}
                </p>
                <StudentList
                  students={view.submitted}
                  empty="No submissions yet."
                />
              </div>
            </div>
          </Panel>
        </aside>
      </div>
    </>
  );
}
