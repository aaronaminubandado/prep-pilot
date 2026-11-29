import Link from "next/link";
import type { LessonStatus } from "@/lib/schemas";

const STEPS = [
  {
    key: "analysis",
    label: "Analysis",
    href: (id: string) => `/lessons/${id}/analysis`,
  },
  {
    key: "pre",
    label: "Pre-quiz",
    href: (id: string) => `/lessons/${id}/quiz/pre`,
  },
  {
    key: "insights",
    label: "Insights",
    href: (id: string) => `/lessons/${id}/insights`,
  },
  {
    key: "post",
    label: "Post-quiz",
    href: (id: string) => `/lessons/${id}/quiz/post`,
  },
  {
    key: "results",
    label: "Results",
    href: (id: string) => `/lessons/${id}/results`,
  },
] as const;

export type LessonStep = (typeof STEPS)[number]["key"];

export function lessonEntryHref(
  lessonId: string,
  status: LessonStatus,
): string {
  switch (status) {
    case "pre_quiz_open":
      return `/lessons/${lessonId}/quiz/pre`;
    case "ready_to_teach":
      return `/lessons/${lessonId}/insights`;
    case "post_quiz_open":
      return `/lessons/${lessonId}/quiz/post`;
    case "complete":
      return `/lessons/${lessonId}/results`;
    default:
      return `/lessons/${lessonId}/analysis`;
  }
}

/** The five lesson steps as numbered tabs on the header band's bottom edge. */
export function LessonStepper({
  lessonId,
  current,
}: {
  lessonId: string;
  current: LessonStep;
}) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <div className="relative">
      <nav
        aria-label="Lesson steps"
        className="no-scrollbar -mx-4 overflow-x-auto px-4 pr-10 sm:mx-0 sm:px-0 sm:pr-0"
      >
        <ol className="flex min-w-max gap-4 sm:gap-6">
          {STEPS.map((step, index) => {
            const state =
              index < currentIndex
                ? "done"
                : index === currentIndex
                  ? "current"
                  : "upcoming";
            return (
              <li key={step.key}>
                <Link
                  href={step.href(lessonId)}
                  aria-current={state === "current" ? "step" : undefined}
                  data-state={state}
                  className="step-tab"
                >
                  <span className="step-tab-index" aria-hidden>
                    {index + 1}
                  </span>
                  {step.label}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
      <div
        className="from-card pointer-events-none absolute inset-y-0 -right-4 w-8 bg-gradient-to-l to-transparent sm:hidden"
        aria-hidden
      />
    </div>
  );
}
