"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import type {
  IdentifyStudentResponse,
  StudentQuizView,
  SubmitResponsesResponse,
} from "@/lib/schemas";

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
      view.questions.length
        ? ((index + (feedback ? 1 : 0)) / view.questions.length) * 100
        : 0,
    [feedback, index, view.questions.length],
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

  if (!identity) {
    return (
      <AppShell student>
        <div className="mx-auto max-w-md space-y-4">
          <h1 className="text-[28px] font-semibold">Enter your student ID</h1>
          <p className="text-muted-foreground text-sm">
            {view.courseName} · {view.lessonTitle}
          </p>
          <form className="space-y-3" onSubmit={identify}>
            <div className="space-y-1.5">
              <Label htmlFor="student-code">Student ID</Label>
              <Input
                id="student-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="bg-sunken rounded-xl font-mono"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="bg-primary text-primary-foreground hover:bg-brand-hover w-full rounded-full"
            >
              Continue
            </Button>
          </form>
        </div>
      </AppShell>
    );
  }

  if (identity.alreadySubmitted || feedback) {
    return (
      <AppShell student>
        <div className="mx-auto max-w-xl space-y-4">
          <h1 className="text-[28px] font-semibold">Thanks, {identity.name}</h1>
          {feedback ? (
            <>
              <ul className="space-y-2">
                {feedback.concepts.map((c) => (
                  <li key={c.conceptName} className="text-sm">
                    {c.conceptName}: {c.correct} of {c.total} correct
                  </li>
                ))}
              </ul>
              {feedback.wrongAnswers.length > 0 ? (
                <section className="border-border rounded-[20px] border p-5">
                  <h2 className="mb-2 font-semibold">Why those were wrong</h2>
                  <ul className="space-y-3 text-sm">
                    {feedback.wrongAnswers.map((item) => (
                      <li key={item.questionId}>
                        <p className="font-medium">{item.prompt}</p>
                        <p className="text-muted-foreground">
                          {item.selected === null
                            ? "You chose I don't know."
                            : item.explanation}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              You already submitted this quiz.
            </p>
          )}
        </div>
      </AppShell>
    );
  }

  const options = [...(question?.options ?? []), "I don't know"];

  return (
    <AppShell student>
      <div className="mx-auto max-w-xl space-y-4">
        <div>
          <p className="text-muted-foreground text-[13px]">{identity.name}</p>
          <h1 className="text-foreground text-lg font-semibold">
            Question {index + 1} of {view.questions.length}
          </h1>
          <Progress value={progress} className="bg-sunken mt-3 h-2" />
        </div>
        <p className="text-foreground text-[18px]">{question?.prompt}</p>
        <ul className="space-y-2">
          {options.map((option, optionIndex) => {
            const value =
              optionIndex === options.length - 1 ? null : optionIndex;
            const selected = answers[question.id] === value;
            return (
              <li key={`${question.id}-${option}`}>
                <button
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [question.id]: value,
                    }))
                  }
                  className={`w-full rounded-xl border px-3.5 py-3 text-left text-sm ${
                    selected
                      ? "border-primary bg-brand-wash"
                      : "border-border hover:bg-sunken"
                  }`}
                >
                  {option}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            Back
          </Button>
          {index < view.questions.length - 1 ? (
            <Button
              type="button"
              className="bg-primary text-primary-foreground rounded-full"
              disabled={answers[question.id] === undefined}
              onClick={() => setIndex((i) => i + 1)}
            >
              Next
            </Button>
          ) : (
            <Button
              type="button"
              className="bg-primary text-primary-foreground rounded-full"
              disabled={busy || answers[question.id] === undefined}
              onClick={submit}
            >
              Submit
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}
