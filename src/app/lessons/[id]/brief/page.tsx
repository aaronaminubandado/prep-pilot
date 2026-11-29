import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeftIcon } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EditDialog } from "@/components/edit-dialog";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { PrintButton } from "@/components/print-button";
import { getLessonBrief } from "@/lib/queries";

export default function LessonBriefPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <LessonBriefBody params={params} />
    </Suspense>
  );
}

async function LessonBriefBody({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const brief = await getLessonBrief(id);

  return (
    <AppShell
      header={
        <PageHeader
          breadcrumbs={[
            { label: "Courses", href: "/" },
            {
              label: brief.lesson.courseName,
              href: `/courses/${brief.lesson.courseId}`,
            },
            {
              label: `Lesson ${brief.lesson.order}`,
              href: `/lessons/${brief.lesson.id}/analysis`,
            },
            { label: "Brief" },
          ]}
          title={brief.lesson.title}
          meta={
            <EditDialog
              endpoint={`/api/lessons/${brief.lesson.id}`}
              title="Edit lesson title"
              buttonLabel="Edit lesson title"
              fields={[
                {
                  name: "title",
                  label: "Lesson title",
                  value: brief.lesson.title,
                  maxLength: 160,
                },
              ]}
            />
          }
          description="One-page printable lesson brief"
          actions={
            <>
              <Link
                href={`/lessons/${brief.lesson.id}/analysis`}
                className="btn-secondary"
              >
                <ArrowLeftIcon className="size-4" aria-hidden />
                Back to analysis
              </Link>
              <Link
                href={`/lessons/${brief.lesson.id}/handout`}
                className="btn-secondary"
              >
                Student handout
              </Link>
              <PrintButton />
            </>
          }
        />
      }
    >
      <article className="panel mx-auto max-w-3xl space-y-6 p-5 sm:p-8 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header>
          <p className="text-muted-foreground text-[13px]">
            {brief.lesson.courseName} · Lesson {brief.lesson.order}
          </p>
          <h2 className="page-title mt-1">{brief.lesson.title}</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            One-page lesson brief
          </p>
        </header>

        <section>
          <h3 className="panel-title mb-2">Learning objectives</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {brief.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="panel-title mb-2">Prerequisites</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {brief.prerequisites.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="panel-title mb-2">Objectives</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {brief.objectivesConcepts.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h3 className="panel-title mb-2">Section outline</h3>
          <ol className="space-y-1 text-sm">
            {brief.sectionOutline.map((s) => (
              <li key={s.order} className="flex justify-between gap-3">
                <span>
                  {s.order}. {s.title}
                </span>
                <span className="text-muted-foreground">
                  risk {s.risk} of 3
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h3 className="panel-title mb-2">
            Accepted instructional risk indicators
          </h3>
          {brief.acceptedFindings.length === 0 ? (
            <p className="text-muted-foreground text-sm">None accepted yet.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {brief.acceptedFindings.map((f, i) => (
                <li key={`${f.sectionTitle}-${i}`}>
                  <p className="font-medium">
                    {f.sectionTitle} · {f.type.replaceAll("_", " ")} (severity{" "}
                    {f.severity})
                  </p>
                  <p>{f.suggestion}</p>
                  {f.draft ? (
                    <p className="text-muted-foreground mt-1 italic">
                      {f.draft}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </AppShell>
  );
}
