import { ResultsClient } from "@/components/results-client";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { getResultsView } from "@/lib/queries";

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const view = await getResultsView(id);

  return (
    <LessonWorkspace lesson={view.lesson} step="results">
      <ResultsClient view={view} />
    </LessonWorkspace>
  );
}
