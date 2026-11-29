import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ChartColumnIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  FileSearchIcon,
  LibraryIcon,
  ScaleIcon,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AddCourseDialog } from "@/components/add-course-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { getCourses } from "@/lib/queries";

const LESSON_STEPS = [
  {
    icon: FileSearchIcon,
    title: "Analyse the material",
    text: "Upload a PDF or paste text to get instructional risk indicators for each section.",
  },
  {
    icon: ClipboardListIcon,
    title: "Send a pre-quiz",
    text: "Check the prerequisites you choose before you teach.",
  },
  {
    icon: ChartColumnIcon,
    title: "Read the insights",
    text: "See who to speak to first and where the class has gaps.",
  },
  {
    icon: ScaleIcon,
    title: "Run post-quiz & compare",
    text: "Send a post-quiz and set predicted difficulty against actual results.",
  },
] as const;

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
    <AppShell
      header={
        <PageHeader
          title="Courses"
          description="Open a course to manage its lessons, roster and quizzes."
          actions={<AddCourseDialog />}
        />
      }
    >
      <div className="page-section">
        {data.courses.length === 0 ? (
          <EmptyState
            icon={<LibraryIcon />}
            title="No courses yet"
            hint="Create a course, then add a lesson and paste your roster."
            action={<AddCourseDialog />}
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.courses.map((course) => (
              <li key={course.id}>
                <Link href={`/courses/${course.id}`} className="tile-link">
                  <span
                    className="bg-brand-soft text-brand-press inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold"
                    aria-hidden
                  >
                    {course.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block truncate text-[15px] font-semibold">
                      {course.name}
                    </span>
                    <span className="text-muted-foreground block text-[13px]">
                      {course.lessonCount} lesson
                      {course.lessonCount === 1 ? "" : "s"}
                    </span>
                  </span>
                  <ChevronRightIcon
                    className="text-muted-foreground size-4 shrink-0"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}

        <Panel title="How a lesson runs" headingLevel={2}>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {LESSON_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span
                  className="bg-status-info text-status-info-foreground inline-flex size-8 shrink-0 items-center justify-center rounded-lg"
                  aria-hidden
                >
                  <step.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-foreground font-medium">
                    {index + 1}. {step.title}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-[13px]">
                    {step.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </AppShell>
  );
}
