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
    <Suspense fallback={<PageFallback />}>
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
    <main className="mx-auto max-w-3xl flex-1 p-8 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/lessons/${id}/brief`}
          className="text-muted-foreground text-sm underline"
        >
          Back to lesson brief
        </Link>
        <PrintButton label="Print handout" />
      </div>

      <article className="border-border bg-card space-y-6 rounded-[20px] border p-6 print:border-0 print:p-0">
        <header>
          <p className="text-muted-foreground text-[13px]">Student handout</p>
          <h1 className="text-[28px] font-semibold">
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
              className="border-border rounded-xl border p-4"
            >
              <h2 className="text-base font-semibold">{item.conceptName}</h2>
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
