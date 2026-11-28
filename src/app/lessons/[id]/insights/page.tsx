import { InsightsClient } from "@/components/insights-client";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { getInsightsView } from "@/lib/queries";

export default async function InsightsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const view = await getInsightsView(id);

  return (
    <LessonWorkspace lesson={view.lesson} step="insights">
      <InsightsClient view={view} />
    </LessonWorkspace>
  );
}
