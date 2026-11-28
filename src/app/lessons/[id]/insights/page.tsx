import { Suspense } from "react";
import { connection } from "next/server";
import { InsightsClient } from "@/components/insights-client";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { PageFallback } from "@/components/page-fallback";
import { getInsightsView } from "@/lib/queries";

export default function InsightsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <InsightsBody params={params} />
    </Suspense>
  );
}

async function InsightsBody({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const view = await getInsightsView(id);

  return (
    <LessonWorkspace lesson={view.lesson} step="insights">
      <InsightsClient view={view} />
    </LessonWorkspace>
  );
}
