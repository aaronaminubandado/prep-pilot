import { Suspense } from "react";
import { connection } from "next/server";
import { AnalysisClient } from "@/components/analysis-client";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { PageFallback } from "@/components/page-fallback";
import { getAnalysisView } from "@/lib/queries";

export default function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <AnalysisBody params={params} />
    </Suspense>
  );
}

async function AnalysisBody({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const view = await getAnalysisView(id);

  return (
    <LessonWorkspace lesson={view.lesson} step="analysis">
      <AnalysisClient view={view} />
    </LessonWorkspace>
  );
}
