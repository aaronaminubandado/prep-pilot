"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { StatusChip, severityTone } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import type { AnalysisView } from "@/lib/schemas";

export function AnalysisClient({ view }: { view: AnalysisView }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(view.sections[0]?.id ?? "");
  const [sections, setSections] = useState(view.sections);
  const [ticked, setTicked] = useState(
    () =>
      new Set(
        view.concepts.filter((c) => c.kind === "prerequisite").map((c) => c.id),
      ),
  );
  const [busy, setBusy] = useState(false);

  const selected = useMemo(
    () => sections.find((s) => s.id === selectedId) ?? sections[0],
    [sections, selectedId],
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
      prev.map((section) => ({
        ...section,
        findings: section.findings.map((f) =>
          f.id === findingId ? { ...f, teacherStatus } : f,
        ),
      })),
    );
  }

  async function draftFinding(findingId: string) {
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

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr_0.8fr]">
      <section className="border-border bg-card rounded-[20px] border p-5">
        <h2 className="mb-3 text-base font-semibold">Sections</h2>
        <ul className="space-y-2">
          {sections.map((section) => (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => setSelectedId(section.id)}
                className={`w-full rounded-xl px-3.5 py-3 text-left transition-colors ${
                  selected?.id === section.id
                    ? "bg-brand-wash"
                    : "hover:bg-sunken"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{section.title}</span>
                  <StatusChip
                    label={`Risk ${section.risk}`}
                    count={`${section.findings.filter((f) => f.teacherStatus !== "dismissed").length} open`}
                    tone={severityTone(
                      (section.risk === 0 ? 1 : section.risk) as 1 | 2 | 3,
                    )}
                  />
                </div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-border bg-card rounded-[20px] border p-5">
        <h2 className="mb-1 text-base font-semibold">
          Instructional risk indicators
        </h2>
        <p className="text-muted-foreground mb-3 text-[13px]">
          {selected?.title}
        </p>
        <ul className="space-y-3">
          {selected?.findings.map((finding) => (
            <li
              key={finding.id}
              className="border-border rounded-xl border p-3"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <StatusChip
                  label={finding.type.replaceAll("_", " ")}
                  count={`severity ${finding.severity}`}
                  tone={severityTone(finding.severity as 1 | 2 | 3)}
                />
                <span className="text-muted-foreground text-[13px]">
                  {finding.teacherStatus}
                </span>
              </div>
              <p className="text-sm">{finding.explanation}</p>
              <p className="text-muted-foreground mt-1 text-[13px]">
                {finding.suggestion}
              </p>
              {finding.draft ? (
                <pre className="bg-sunken mt-2 rounded-xl p-3 text-sm whitespace-pre-wrap">
                  {finding.draft}
                </pre>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateFinding(finding.id, "accepted")}
                >
                  Accept
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateFinding(finding.id, "dismissed")}
                >
                  Dismiss
                </Button>
                {finding.teacherStatus === "accepted" ? (
                  <Button
                    type="button"
                    size="sm"
                    className="btn-primary"
                    onClick={() => draftFinding(finding.id)}
                  >
                    Draft this
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <aside className="space-y-4">
        <section className="border-border bg-card rounded-[20px] border p-5">
          <h2 className="mb-2 text-base font-semibold">Prerequisites</h2>
          <p className="text-muted-foreground mb-3 text-[13px]">
            Untick any you do not want tested
          </p>
          <ul className="space-y-2">
            {prerequisites.map((concept) => (
              <li key={concept.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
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
                  {concept.name}
                </label>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            className="btn-primary mt-4 w-full"
            disabled={busy || ticked.size === 0}
            onClick={generatePreQuiz}
          >
            {busy ? "Generating…" : "Generate pre-quiz"}
          </Button>
          <a
            href={`/lessons/${view.lesson.id}/brief`}
            className="text-muted-foreground mt-3 block text-center text-[13px] underline"
          >
            Printable lesson brief
          </a>
        </section>
        {view.reviewGuide ? (
          <section className="border-border bg-card rounded-[20px] border p-5">
            <h2 className="mb-2 text-base font-semibold">Review guide</h2>
            <p className="text-muted-foreground mb-2 text-[13px]">
              From {view.reviewGuide.previousLessonTitle}
            </p>
            <ul className="space-y-2 text-sm">
              {view.reviewGuide.items.map((item) => (
                <li key={item.conceptName}>
                  <p className="font-medium">{item.conceptName}</p>
                  <p className="text-muted-foreground">{item.reason}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
