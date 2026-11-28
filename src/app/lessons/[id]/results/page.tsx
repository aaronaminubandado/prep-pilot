import { Suspense } from "react";
import { connection } from "next/server";
import { ResultsClient } from "@/components/results-client";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { PageFallback } from "@/components/page-fallback";
import { getResultsView } from "@/lib/queries";

export default function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <ResultsBody params={params} />
    </Suspense>
  );
}

async function ResultsBody({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const view = await getResultsView(id);

  return (
    <LessonWorkspace lesson={view.lesson} step="results">
      <ResultsClient view={view} />
    </LessonWorkspace>
  );
}
