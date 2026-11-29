import { AppShell } from "@/components/app-shell";
import { LessonStepper, type LessonStep } from "@/components/lesson-stepper";
import { PageHeader } from "@/components/page-header";
import {
  StatusChip,
  formatLessonStatus,
  lessonStatusStage,
  lessonStatusTone,
} from "@/components/status-chip";
import type { LessonHeader } from "@/lib/schemas";

/** Shared frame for the four lesson steps (screens 4 to 7). */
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
    <AppShell
      header={
        <PageHeader
          breadcrumbs={[
            { label: "Courses", href: "/" },
            { label: lesson.courseName, href: `/courses/${lesson.courseId}` },
            { label: `Lesson ${lesson.order}` },
          ]}
          title={lesson.title}
          meta={
            <StatusChip
              label={formatLessonStatus(lesson.status)}
              count={lessonStatusStage(lesson.status)}
              tone={lessonStatusTone(lesson.status)}
            />
          }
          tabs={<LessonStepper lessonId={lesson.id} current={step} />}
        />
      }
    >
      <div className="page-section">{children}</div>
    </AppShell>
  );
}
