import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { PageFallback } from "@/components/page-fallback";
import { RosterPanel } from "@/components/roster-panel";
import { StatusChip } from "@/components/status-chip";
import { getCourse } from "@/lib/queries";
import type { LessonStatus } from "@/lib/schemas";

function statusLabel(status: LessonStatus): string {
  return status.replaceAll("_", " ");
}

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

  return (
    <AppShell section={course.name}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-[13px]">Course</p>
          <h1 className="text-[28px] font-semibold">{course.name}</h1>
        </div>
        <Link
          href={`/courses/${course.id}/lessons/new`}
          className="btn-primary"
        >
          + Lesson
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="border-border bg-card rounded-[20px] border p-5">
          <h2 className="mb-3 text-base font-semibold">Lessons</h2>
          {course.lessons.length === 0 ? (
            <p className="text-muted-foreground text-sm">No lessons yet.</p>
          ) : (
            <ul className="divide-border divide-y">
              {course.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={`/lessons/${lesson.id}/analysis`}
                    className="hover:bg-sunken flex items-center justify-between gap-3 rounded-xl px-3.5 py-3"
                  >
                    <div>
                      <p className="text-muted-foreground text-[13px]">
                        Lesson {lesson.order}
                      </p>
                      <p className="font-medium">{lesson.title}</p>
                    </div>
                    <StatusChip
                      label={statusLabel(lesson.status)}
                      count={`${lesson.order}`}
                      tone="low"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <RosterPanel courseId={course.id} roster={course.roster} />
      </div>
    </AppShell>
  );
}
