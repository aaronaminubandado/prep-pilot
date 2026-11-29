import Link from "next/link";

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

/** The four lesson steps as numbered tabs on the header band's bottom edge. */
export function LessonStepper({
  lessonId,
  current,
}: {
  lessonId: string;
  current: LessonStep;
}) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <nav
      aria-label="Lesson steps"
      className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ol className="flex min-w-max gap-5 sm:gap-7">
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
  );
}
