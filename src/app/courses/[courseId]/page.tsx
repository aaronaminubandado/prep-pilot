import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpenIcon, PlusIcon } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EditDialog } from "@/components/edit-dialog";
import { EmptyState } from "@/components/empty-state";
import { lessonEntryHref } from "@/components/lesson-stepper";
import { ListRow } from "@/components/list-row";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { RosterPanel } from "@/components/roster-panel";
import {
  StatusChip,
  formatLessonStatus,
  lessonStatusStage,
  lessonStatusTone,
} from "@/components/status-chip";
import { getCourse } from "@/lib/queries";

export default function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <CourseBody params={params} />
    </Suspense>
  );
}

async function CourseBody({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  await connection();
  const { courseId } = await params;
  const course = await getCourse(courseId);
  const newLessonHref = `/courses/${course.id}/lessons/new`;

  return (
    <AppShell
      header={
        <PageHeader
          breadcrumbs={[
            { label: "Courses", href: "/" },
            { label: course.name },
          ]}
          title={course.name}
          meta={
            <EditDialog
              endpoint={`/api/courses/${course.id}`}
              title="Edit course name"
              description="Students and lessons keep their links."
              buttonLabel="Edit course name"
              fields={[
                {
                  name: "name",
                  label: "Course name",
                  value: course.name,
                  maxLength: 120,
                },
              ]}
            />
          }
          description={`${course.lessons.length} lesson${
            course.lessons.length === 1 ? "" : "s"
          } · ${course.roster.length} student${
            course.roster.length === 1 ? "" : "s"
          }`}
          actions={
            <Link href={newLessonHref} className="btn-primary">
              <PlusIcon className="size-4" aria-hidden />
              New lesson
            </Link>
          }
        />
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Lessons"
          description="In curriculum order"
          headingLevel={2}
          flush={course.lessons.length > 0}
        >
          {course.lessons.length === 0 ? (
            <EmptyState
              icon={<BookOpenIcon />}
              title="No lessons yet"
              hint="Upload material to run the analysis and generate a pre-quiz."
              action={
                <Link href={newLessonHref} className="btn-primary">
                  <PlusIcon className="size-4" aria-hidden />
                  New lesson
                </Link>
              }
            />
          ) : (
            <ul className="divide-border divide-y">
              {course.lessons.map((lesson) => {
                const chip = (
                  <StatusChip
                    label={formatLessonStatus(lesson.status)}
                    count={lessonStatusStage(lesson.status)}
                    tone={lessonStatusTone(lesson.status)}
                  />
                );
                return (
                  <li key={lesson.id}>
                    <ListRow
                      href={lessonEntryHref(lesson.id, lesson.status)}
                      leading={
                        <span className="bg-secondary text-muted-foreground inline-flex size-8 items-center justify-center rounded-lg text-xs font-semibold tabular-nums">
                          {lesson.order}
                        </span>
                      }
                      trailing={<span className="hidden sm:block">{chip}</span>}
                    >
                      <p className="text-foreground truncate font-medium">
                        {lesson.title}
                      </p>
                      <div className="mt-1.5 sm:hidden">{chip}</div>
                    </ListRow>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <RosterPanel courseId={course.id} roster={course.roster} />
      </div>
    </AppShell>
  );
}
