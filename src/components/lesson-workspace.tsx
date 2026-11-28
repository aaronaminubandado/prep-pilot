import { AppShell } from "@/components/app-shell";
import { LessonStepper, type LessonStep } from "@/components/lesson-stepper";
import type { LessonHeader } from "@/lib/schemas";

export function LessonWorkspace({
  lesson,
  step,
  children,
}: {
  lesson: LessonHeader;
  step: LessonStep;
  children: React.ReactNode;
}) {
  return (
    <AppShell section={lesson.courseName}>
      <div className="mb-4">
        <p className="text-muted-foreground text-[13px]">
          Lesson {lesson.order}
        </p>
        <h1 className="text-foreground text-[28px] font-semibold">
          {lesson.title}
        </h1>
      </div>
      <LessonStepper lessonId={lesson.id} current={step} />
      {children}
    </AppShell>
  );
}
