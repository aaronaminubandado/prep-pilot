"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleCheckIcon,
  HelpCircleIcon,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { BusyLabel } from "@/components/busy-label";
import { Meter } from "@/components/meter";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import type {
  IdentifyStudentResponse,
  StudentQuizView,
  SubmitResponsesResponse,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

const OPTION_KEYS = "ABCDEFGH";

export function StudentQuizFlow({ view }: { view: StudentQuizView }) {
  const [identity, setIdentity] = useState<IdentifyStudentResponse | null>(
    null,
  );
  const [code, setCode] = useState("");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<
    Record<string, number | null | undefined>
  >({});
  const [feedback, setFeedback] = useState<SubmitResponsesResponse | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  const question = view.questions[index];
  const progress = useMemo(
    () =>
      view.questions.length ? ((index + 1) / view.questions.length) * 100 : 0,
    [index, view.questions.length],
  );

  async function identify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(
        `/api/assessments/${view.assessmentId}/identify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentCode: code }),
        },
      );
      const json = (await res.json()) as IdentifyStudentResponse & {
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "ID not found");
        return;
      }
      setIdentity(json);
      if (json.alreadySubmitted) {
        toast.message("You already submitted this quiz");
      }
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!identity) return;
    const payload = {
      studentId: identity.studentId,
      answers: view.questions.map((q) => ({
        questionId: q.id,
        selectedIndex:
          answers[q.id] === undefined ? null : (answers[q.id] as number | null),
      })),
    };
    setBusy(true);
    try {
      const res = await fetch(
        `/api/assessments/${view.assessmentId}/responses`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = (await res.json()) as SubmitResponsesResponse & {
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Submit failed");
        return;
      }
      setFeedback(json);
    } finally {
      setBusy(false);
    }
  }

  const kindLabel = view.kind === "pre" ? "Pre-quiz" : "Post-quiz";
  const context = (
    <p className="text-muted-foreground text-[13px]">
      {view.courseName} · {view.lessonTitle} · {kindLabel}
    </p>
  );

  if (view.status !== "open") {
    const isClosed = view.status === "closed";
    return (
      <AppShell student>
        <div className="panel mx-auto max-w-md p-5 sm:p-8">
          {context}
          <h1 className="page-title mt-1">
            {isClosed ? "This quiz is closed" : "This quiz is not open yet"}
          </h1>
          <p className="text-muted-foreground mt-2">
            {isClosed
              ? `Submissions for this ${kindLabel.toLowerCase()} have closed. Check with your teacher if you still need to complete it.`
              : `Your teacher is still preparing this ${kindLabel.toLowerCase()}. Check back once they share the open link.`}
          </p>
        </div>
      </AppShell>
    );
  }

  if (view.questions.length === 0) {
    return (
      <AppShell student>
        <div className="panel mx-auto max-w-md p-5 sm:p-8">
          {context}
          <h1 className="page-title mt-1">No questions yet</h1>
          <p className="text-muted-foreground mt-2">
            No questions are available in this {kindLabel.toLowerCase()} yet.
          </p>
        </div>
      </AppShell>
    );
  }

  if (!identity) {
    return (
      <AppShell student>
        <div className="panel mx-auto max-w-md p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip
              label={kindLabel}
              count={`${view.questions.length} question${
                view.questions.length === 1 ? "" : "s"
              }`}
              tone="info"
            />
            <span className="text-muted-foreground text-xs">
              Ungraded check-in
            </span>
          </div>
          <p className="text-muted-foreground mt-3 text-[13px]">
            {view.courseName} · {view.lessonTitle}
          </p>
          <h1 className="page-title mt-1">Enter your student ID</h1>
          <p className="text-muted-foreground mt-1">
            Use the ID on your class list. Your answers help your teacher plan
            the lesson — if you aren&apos;t sure yet, choosing &ldquo;I
            don&apos;t know&rdquo; is always fine.
          </p>
          <form className="mt-6 space-y-5" onSubmit={identify}>
            <div className="space-y-1.5">
              <Label htmlFor="student-code">Student ID</Label>
              <Input
                id="student-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="h-11 font-mono"
                placeholder="e.g. S1001"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                required
              />
            </div>
            <Button type="submit" size="lg" disabled={busy} className="w-full">
              <BusyLabel busy={busy} idle="Continue" busyText="Checking…" />
            </Button>
          </form>
        </div>
      </AppShell>
    );
  }

  if (identity.alreadySubmitted || feedback) {
    return (
      <AppShell student>
        <div className="space-y-6">
          <div className="panel p-5 sm:p-8">
            <span
              className="bg-status-secure text-status-secure-foreground inline-flex size-10 items-center justify-center rounded-lg"
              aria-hidden
            >
              <CircleCheckIcon className="size-5" />
            </span>
            <h1 className="page-title mt-3">Thanks, {identity.name}</h1>
            <p className="text-muted-foreground mt-1">
              {feedback
                ? "Your answers are in. Here is how you did on each concept."
                : "You already submitted this quiz."}
            </p>
            <div className="mt-2">{context}</div>
          </div>

          {feedback ? (
            <>
              <section className="panel">
                <h2 className="panel-title border-border border-b px-4 py-3.5 sm:px-5">
                  Your scores
                </h2>
                <ul className="space-y-5 p-4 sm:p-5">
                  {feedback.concepts.map((c) => (
                    <li key={c.conceptName}>
                      <Meter
                        label={c.conceptName}
                        value={c.correct}
                        total={c.total}
                        unit="correct"
                        tone="info"
                      />
                    </li>
                  ))}
                </ul>
              </section>

              {feedback.wrongAnswers.length > 0 ? (
                <section className="panel">
                  <h2 className="panel-title border-border border-b px-4 py-3.5 sm:px-5">
                    Why those were wrong
                  </h2>
                  <ul className="divide-border divide-y">
                    {feedback.wrongAnswers.map((item) => (
                      <li key={item.questionId} className="px-4 py-4 sm:px-5">
                        <p className="text-foreground font-medium">
                          {item.prompt}
                        </p>
                        {item.selected !== null ? (
                          <p className="text-muted-foreground mt-1.5 text-[13px]">
                            You chose: {item.selected}
                          </p>
                        ) : null}
                        <p className="text-foreground mt-1.5">
                          {item.selected === null
                            ? "You chose \"I don't know\" — your teacher will see this hasn't been covered yet."
                            : item.explanation}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          ) : null}
        </div>
      </AppShell>
    );
  }

  const options = question?.options ?? [];
  const isLast = index >= view.questions.length - 1;
  const unanswered = answers[question.id] === undefined;
  const dontKnowSelected = answers[question.id] === null;

  return (
    <AppShell student>
      <div className="panel">
        <div className="border-border border-b p-5 sm:px-8">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-foreground text-sm font-semibold tabular-nums">
              Question {index + 1} of {view.questions.length}
            </p>
            <p className="text-muted-foreground truncate text-[13px]">
              {identity.name} · {kindLabel}
            </p>
          </div>
          <Progress
            value={progress}
            className="mt-3"
            aria-label={`Question ${index + 1} of ${view.questions.length}`}
          />
        </div>

        <div className="p-5 sm:p-8">
          <h1
            id="question-prompt"
            className="text-foreground text-lg leading-snug font-semibold sm:text-xl"
          >
            {question?.prompt}
          </h1>
          <ul
            className="mt-5 space-y-2.5"
            role="group"
            aria-labelledby="question-prompt"
          >
            {options.map((option, optionIndex) => {
              const selected = answers[question.id] === optionIndex;
              return (
                <li key={`${question.id}-${optionIndex}`}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [question.id]: optionIndex,
                      }))
                    }
                    className="choice min-h-12"
                  >
                    <span className="choice-key" aria-hidden>
                      {OPTION_KEYS[optionIndex] ?? ""}
                    </span>
                    <span className="text-foreground">{option}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-5">
            <div className="mb-3 flex items-center gap-3" aria-hidden>
              <span className="bg-border h-px flex-1" />
              <span className="text-muted-foreground text-xs">
                not sure yet?
              </span>
              <span className="bg-border h-px flex-1" />
            </div>
            <button
              type="button"
              aria-pressed={dontKnowSelected}
              onClick={() =>
                setAnswers((prev) => ({
                  ...prev,
                  [question.id]: null,
                }))
              }
              className={cn(
                "choice min-h-12 border-dashed",
                !dontKnowSelected && "bg-sunken",
              )}
            >
              <span className="choice-key" aria-hidden>
                <HelpCircleIcon className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-foreground block font-medium">
                  I don&apos;t know
                </span>
                <span className="text-muted-foreground block text-xs">
                  Helps your teacher see what hasn&apos;t been learned yet
                </span>
              </span>
            </button>
          </div>
        </div>

        <div className="border-border bg-sunken flex items-center justify-between gap-3 rounded-b-xl border-t px-5 py-4 sm:px-8">
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            <ArrowLeftIcon aria-hidden />
            Back
          </Button>
          {isLast ? (
            <Button
              type="button"
              size="lg"
              disabled={busy || unanswered}
              onClick={submit}
            >
              <BusyLabel busy={busy} idle="Submit" busyText="Submitting…" />
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              disabled={unanswered}
              onClick={() => setIndex((i) => i + 1)}
            >
              Next
              <ArrowRightIcon aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}
