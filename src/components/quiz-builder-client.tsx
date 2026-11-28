"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { QuizBuilderView } from "@/lib/schemas";

export function QuizBuilderClient({ view }: { view: QuizBuilderView }) {
  const router = useRouter();
  const [questions, setQuestions] = useState(view.assessment?.questions ?? []);
  const [status, setStatus] = useState(view.assessment?.status ?? "draft");
  const [busy, setBusy] = useState(false);
  const assessmentId = view.assessment?.id;

  async function save(nextStatus?: "open" | "closed") {
    if (!assessmentId) return;
    setBusy(true);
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
      setBusy(false);
    }
  }

  async function send() {
    if (!assessmentId) return;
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
  }

  function copyLink() {
    if (!view.quizUrl) return;
    void navigator.clipboard.writeText(view.quizUrl);
    toast.success("Link copied");
  }

  if (!view.assessment) {
    return (
      <p className="border-border bg-card text-muted-foreground rounded-[20px] border p-5 text-sm">
        No {view.kind}-quiz yet. Generate it from the analysis step.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold capitalize">
            {view.kind}-quiz builder
          </h2>
          <p className="text-muted-foreground text-[13px]">Status: {status}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status === "draft" ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => save()}
              >
                Save edits
              </Button>
              <Button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => save("open")}
              >
                Publish
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={copyLink}>
                Copy link
              </Button>
              <Button type="button" className="btn-primary" onClick={send}>
                Email link to class
              </Button>
            </>
          )}
        </div>
      </div>

      <ul className="space-y-3">
        {questions.map((question, index) => (
          <li
            key={question.id}
            className="border-border bg-card rounded-[20px] border p-5"
          >
            <p className="text-muted-foreground mb-2 text-[13px]">
              {question.conceptName}
            </p>
            {status === "draft" ? (
              <Input
                value={question.prompt}
                onChange={(e) => {
                  const value = e.target.value;
                  setQuestions((prev) =>
                    prev.map((q, i) =>
                      i === index ? { ...q, prompt: value } : q,
                    ),
                  );
                }}
                className="bg-sunken mb-3 rounded-xl"
              />
            ) : (
              <p className="mb-3 font-medium">{question.prompt}</p>
            )}
            <ul className="space-y-1 text-sm">
              {question.options.map((option, optionIndex) => (
                <li key={`${question.id}-${optionIndex}`}>
                  {optionIndex === question.correctIndex ? "✓ " : "· "}
                  {option.text}
                  {option.misconception ? (
                    <span className="text-muted-foreground">
                      {" "}
                      ({option.misconception})
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            {status === "draft" ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="mt-3"
                onClick={() =>
                  setQuestions((prev) => prev.filter((_, i) => i !== index))
                }
              >
                Delete
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="border-border bg-card rounded-[20px] border p-5">
          <h3 className="mb-2 font-semibold">
            Submitted ({view.submitted.length})
          </h3>
          <ul className="space-y-1 text-sm">
            {view.submitted.map((s) => (
              <li key={s.id}>{s.name}</li>
            ))}
          </ul>
        </section>
        <section className="border-border bg-card rounded-[20px] border p-5">
          <h3 className="mb-2 font-semibold">
            Not submitted ({view.notSubmitted.length})
          </h3>
          <ul className="space-y-1 text-sm">
            {view.notSubmitted.map((s) => (
              <li key={s.id}>{s.name}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
