import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { PageFallback } from "@/components/page-fallback";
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
    <main className="mx-auto max-w-3xl flex-1 p-8 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/lessons/${brief.lesson.id}/analysis`}
          className="text-muted-foreground text-sm underline"
        >
          Back to analysis
        </Link>
        <div className="flex gap-2">
          <Link
            href={`/lessons/${brief.lesson.id}/handout`}
            className="text-muted-foreground text-sm underline"
          >
            Student handout
          </Link>
          <PrintButton />
        </div>
      </div>

      <article className="border-border bg-card space-y-6 rounded-[20px] border p-6 print:border-0 print:p-0">
        <header>
          <p className="text-muted-foreground text-[13px]">
            {brief.lesson.courseName} · Lesson {brief.lesson.order}
          </p>
          <h1 className="text-[28px] font-semibold">{brief.lesson.title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            One-page lesson brief
          </p>
        </header>

        <section>
          <h2 className="mb-2 text-base font-semibold">Learning objectives</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {brief.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <h2 className="mb-2 text-base font-semibold">Prerequisites</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {brief.prerequisites.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-2 text-base font-semibold">Objectives</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {brief.objectivesConcepts.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold">Section outline</h2>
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
          <h2 className="mb-2 text-base font-semibold">
            Accepted instructional risk indicators
          </h2>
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
    </main>
  );
}
