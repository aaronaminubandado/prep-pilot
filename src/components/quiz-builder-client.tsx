"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckIcon,
  ClipboardListIcon,
  CopyIcon,
  MailIcon,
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
import { Input } from "@/components/ui/input";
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
    "save" | "publish" | "send" | "generate" | null
  >(null);
  const assessmentId = view.assessment?.id;
  const kindLabel = view.kind === "pre" ? "Pre-quiz" : "Post-quiz";

  async function save(nextStatus?: "open" | "closed") {
    if (!assessmentId) return;
    setBusy(nextStatus === "open" ? "publish" : "save");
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
          prompt: q.prompt,
          options: q.options,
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
      toast.success(nextStatus === "open" ? "Published" : "Saved");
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

  return (
    <>
      <KindSwitch lessonId={view.lesson.id} kind={view.kind} />

      <SectionHeader
        title={`${kindLabel} builder`}
        description={
          status === "draft"
            ? "Edit the questions, then publish to get the student link."
            : status === "open"
              ? "This quiz is published. Questions can no longer be edited."
              : "This quiz is closed."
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
                  disabled={busy !== null}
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
                  disabled={busy !== null}
                  onClick={() => save("open")}
                >
                  <BusyLabel
                    busy={busy === "publish"}
                    idle="Publish"
                    busyText="Publishing…"
                  />
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {status !== "draft" ? (
        <Panel
          title="Student link"
          description="Students open this link and enter their student ID."
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="border-border bg-sunken text-foreground min-w-0 flex-1 rounded-lg border px-3 py-2.5 font-mono text-[13px] break-all">
              {view.quizUrl ?? "The link appears once the quiz is published."}
            </p>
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
          </div>
        </Panel>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {questions.length === 0 ? (
          <EmptyState
            icon={<ClipboardListIcon />}
            title="No questions"
            hint="Every question was removed. Reload the page to restore the saved questions."
          />
        ) : (
          <ol className="space-y-4">
            {questions.map((question, index) => (
              <li key={question.id}>
                <Panel
                  title={`Question ${index + 1}`}
                  description={question.conceptName}
                  action={
                    status === "draft" ? (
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
                    ) : null
                  }
                >
                  {status === "draft" ? (
                    <>
                      <label
                        htmlFor={`prompt-${question.id}`}
                        className="sr-only"
                      >
                        Question {index + 1} prompt
                      </label>
                      <Input
                        id={`prompt-${question.id}`}
                        value={question.prompt}
                        onChange={(e) => {
                          const value = e.target.value;
                          setQuestions((prev) =>
                            prev.map((q, i) =>
                              i === index ? { ...q, prompt: value } : q,
                            ),
                          );
                        }}
                      />
                    </>
                  ) : (
                    <p className="text-foreground text-[15px] font-medium">
                      {question.prompt}
                    </p>
                  )}
                  <ul className="mt-4 space-y-2">
                    {question.options.map((option, optionIndex) => {
                      const correct = optionIndex === question.correctIndex;
                      return (
                        <li
                          key={`${question.id}-${optionIndex}`}
                          className={cn(
                            "flex gap-3 rounded-lg border px-3 py-2.5",
                            correct
                              ? "bg-status-secure border-[#b9e0ca]"
                              : "border-border",
                          )}
                        >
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
                              (OPTION_KEYS[optionIndex] ?? optionIndex + 1)
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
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
                ? "Starts once the quiz is published"
                : "Updates when you reload the page"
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
