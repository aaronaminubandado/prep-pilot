import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { NewLessonForm } from "@/components/new-lesson-form";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { getCourse } from "@/lib/queries";
import { NewLessonFallback } from "./loading";

const AFTER_UPLOAD = [
  "The material is split into sections in the order you teach them.",
  "Each section gets instructional risk indicators you can accept or dismiss.",
  "Prerequisite concepts are detected so you can choose which to pre-quiz.",
];

export default function NewLessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ notes?: string; from?: string }>;
}) {
  return (
    <Suspense fallback={<NewLessonFallback />}>
      <NewLessonBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function NewLessonBody({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ notes?: string; from?: string }>;
}) {
  await connection();
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  const course = await getCourse(courseId).catch(() => null);
  const courseName = course?.name ?? "Course";

  return (
    <AppShell
      header={
        <PageHeader
          breadcrumbs={[
            { label: "Courses", href: "/" },
            { label: courseName, href: `/courses/${courseId}` },
            { label: "New lesson" },
          ]}
          title="New lesson"
          description="Add a name, the learning objectives, and the material. The analysis starts as soon as you create the lesson."
        />
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <NewLessonForm
          courseId={courseId}
          initialNotes={query.notes}
          fromLesson={query.from}
        />
        <Panel title="What happens next" headingLevel={2}>
          <ol className="space-y-3">
            {AFTER_UPLOAD.map((text, index) => (
              <li key={text} className="flex gap-3">
                <span
                  className="bg-secondary text-muted-foreground inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <span className="text-muted-foreground text-[13px]">
                  {text}
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </AppShell>
  );
}
