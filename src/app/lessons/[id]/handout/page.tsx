import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { PageFallback } from "@/components/page-fallback";
import { PrintButton } from "@/components/print-button";
import { getStudentHandout } from "@/lib/queries";

export default function StudentHandoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback student />}>
      <StudentHandoutBody params={params} />
    </Suspense>
  );
}

async function StudentHandoutBody({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const handout = await getStudentHandout(id);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/lessons/${id}/brief`} className="btn-secondary">
          Back to lesson brief
        </Link>
        <PrintButton label="Print handout" />
      </div>

      <article className="panel space-y-6 p-5 sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <header>
          <p className="text-muted-foreground text-[13px]">Student handout</p>
          <h1 className="page-title mt-1">
            Getting ready for {handout.newLessonTitle}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            After {handout.previousLessonTitle}
          </p>
        </header>

        <ul className="space-y-4">
          {handout.items.map((item) => (
            <li
              key={item.conceptName}
              className="border-border rounded-lg border p-4"
            >
              <h2 className="panel-title">{item.conceptName}</h2>
              <p className="mt-2 text-sm">{item.remember}</p>
              <p className="text-muted-foreground mt-2 text-sm">
                Try this: {item.tryThis}
              </p>
            </li>
          ))}
        </ul>
      </article>
    </main>
  );
}
