import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { AddCourseDialog } from "@/components/add-course-dialog";
import { PageFallback } from "@/components/page-fallback";
import { getCourses } from "@/lib/queries";

export default function CourseDashboardPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <CourseDashboardBody />
    </Suspense>
  );
}

async function CourseDashboardBody() {
  await connection();
  const data = await getCourses();

  return (
    <AppShell section="Courses">
      <div className="hero-wash mb-5">
        <p className="text-muted-foreground text-[13px]">Teacher workspace</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-foreground text-[28px] font-semibold">
            Your courses
          </h1>
          <AddCourseDialog />
        </div>
      </div>

      {data.courses.length === 0 ? (
        <p className="border-border bg-card text-muted-foreground rounded-[20px] border p-5 text-sm">
          No courses yet. Add one to get started.
        </p>
      ) : (
        <ul className="space-y-2">
          {data.courses.map((course) => (
            <li key={course.id}>
              <Link
                href={`/courses/${course.id}`}
                className="border-border bg-card hover:bg-sunken flex items-center justify-between rounded-xl border px-3.5 py-3 transition-colors duration-150"
              >
                <span className="text-foreground font-medium">
                  {course.name}
                </span>
                <span className="text-muted-foreground text-[13px]">
                  {course.lessonCount} lesson
                  {course.lessonCount === 1 ? "" : "s"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
