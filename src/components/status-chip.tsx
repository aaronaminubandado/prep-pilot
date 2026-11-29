import type { LessonStatus } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export type Tone = "secure" | "developing" | "gap" | "low" | "info";

/** Pastel ground with readable text in the same hue. */
export const toneGround: Record<Tone, string> = {
  secure: "bg-status-secure text-status-secure-foreground",
  developing: "bg-status-developing text-status-developing-foreground",
  gap: "bg-status-gap text-status-gap-foreground",
  low: "bg-status-low text-status-low-foreground",
  info: "bg-status-info text-status-info-foreground",
};

/** Solid fill for dots and meter bars. */
export const toneSolid: Record<Tone, string> = {
  secure: "bg-status-secure-solid",
  developing: "bg-status-developing-solid",
  gap: "bg-status-gap-solid",
  low: "bg-status-low-solid",
  info: "bg-status-info-solid",
};

/** "needs_support" -> "needs support". */
export function humanize(value: string): string {
  return value.replaceAll("_", " ");
}

const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  analysed: "Analysed",
  pre_quiz_open: "Pre-quiz open",
  ready_to_teach: "Ready to teach",
  post_quiz_open: "Post-quiz open",
  complete: "Complete",
};

export function formatLessonStatus(status: LessonStatus): string {
  return LESSON_STATUS_LABELS[status];
}

/** A band or status, always shown with the count it rests on. */
export function StatusChip({
  label,
  count,
  tone,
  className,
}: {
  label: string;
  count: string;
  tone: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-xs leading-4 font-medium",
        toneGround[tone],
        className,
      )}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", toneSolid[tone])}
        aria-hidden
      />
      <span className="truncate first-letter:uppercase">{label}</span>
      <span className="font-normal whitespace-nowrap opacity-80">
        · {count}
      </span>
    </span>
  );
}

export function masteryTone(band: "secure" | "developing" | "gap"): Tone {
  return band;
}

export function readinessTone(
  group: "needs_support" | "on_track" | "ready_to_extend",
): Tone {
  if (group === "needs_support") return "gap";
  if (group === "on_track") return "developing";
  return "secure";
}

export function difficultyTone(bucket: "low" | "medium" | "high"): Tone {
  if (bucket === "low") return "secure";
  if (bucket === "medium") return "developing";
  return "gap";
}

export function verdictTone(
  verdict: "confirmed" | "missed" | "overestimated",
): Tone {
  if (verdict === "confirmed") return "secure";
  if (verdict === "overestimated") return "developing";
  return "gap";
}

export function severityTone(severity: 1 | 2 | 3 | 0): Tone {
  if (severity <= 1) return "low";
  if (severity === 2) return "developing";
  return "gap";
}

export function lessonStatusTone(status: LessonStatus): Tone {
  if (status === "complete") return "secure";
  if (status === "ready_to_teach") return "info";
  if (status === "pre_quiz_open" || status === "post_quiz_open")
    return "developing";
  return "low";
}

/** Where the lesson is in the five-step flow, for the chip's count. */
export function lessonStatusStage(status: LessonStatus): string {
  switch (status) {
    case "pre_quiz_open":
      return "step 2 of 5";
    case "ready_to_teach":
      return "step 3 of 5";
    case "post_quiz_open":
      return "step 4 of 5";
    case "complete":
      return "step 5 of 5";
    default:
      return "step 1 of 5";
  }
}
