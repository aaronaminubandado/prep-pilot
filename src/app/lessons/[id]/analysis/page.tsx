import { AnalysisClient } from "@/components/analysis-client";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { getAnalysisView } from "@/lib/queries";

export default async function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const view = await getAnalysisView(id);

  return (
    <LessonWorkspace lesson={view.lesson} step="analysis">
      <AnalysisClient view={view} />
    </LessonWorkspace>
  );
}
