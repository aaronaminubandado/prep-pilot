import { LessonWorkspace } from "@/components/lesson-workspace";
import { QuizBuilderClient } from "@/components/quiz-builder-client";
import { getQuizBuilderView } from "@/lib/queries";
import { AssessmentKind } from "@/lib/schemas";

export default async function QuizBuilderPage({
  params,
}: {
  params: Promise<{ id: string; kind: string }>;
}) {
  const { id, kind: kindRaw } = await params;
  const kind = AssessmentKind.parse(kindRaw);
  const view = await getQuizBuilderView(id, kind);

  return (
    <LessonWorkspace
      lesson={view.lesson}
      step={kind === "pre" ? "quiz" : "quiz"}
    >
      <QuizBuilderClient view={view} />
    </LessonWorkspace>
  );
}
