import Link from "next/link";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    key: "analysis",
    label: "Analysis",
    href: (id: string) => `/lessons/${id}/analysis`,
  },
  {
    key: "quiz",
    label: "Pre-quiz",
    href: (id: string) => `/lessons/${id}/quiz/pre`,
  },
  {
    key: "insights",
    label: "Insights",
    href: (id: string) => `/lessons/${id}/insights`,
  },
  {
    key: "results",
    label: "Results",
    href: (id: string) => `/lessons/${id}/results`,
  },
] as const;

export type LessonStep = (typeof STEPS)[number]["key"];

export function LessonStepper({
  lessonId,
  current,
}: {
  lessonId: string;
  current: LessonStep;
}) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <nav className="mb-5 flex flex-wrap gap-2" aria-label="Lesson steps">
      {STEPS.map((step, index) => {
        const state =
          index < currentIndex
            ? "done"
            : index === currentIndex
              ? "current"
              : "upcoming";
        return (
          <Link
            key={step.key}
            href={step.href(lessonId)}
            className={cn(
              "rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
              state === "current" && "bg-brand-soft text-brand-press",
              state === "done" &&
                "border-border bg-card text-foreground border",
              state === "upcoming" && "bg-sunken text-muted-foreground",
            )}
          >
            {step.label}
          </Link>
        );
      })}
    </nav>
  );
}
