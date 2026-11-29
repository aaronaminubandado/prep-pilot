import { Suspense } from "react";
import { connection } from "next/server";
import { LessonWorkspace } from "@/components/lesson-workspace";
import { PageFallback } from "@/components/page-fallback";
import { QuizBuilderClient } from "@/components/quiz-builder-client";
import { getQuizBuilderView } from "@/lib/queries";
import { AssessmentKind } from "@/lib/schemas";

export default function QuizBuilderPage({
  params,
}: {
  params: Promise<{ id: string; kind: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <QuizBuilderBody params={params} />
    </Suspense>
  );
}

async function QuizBuilderBody({
  params,
}: {
  params: Promise<{ id: string; kind: string }>;
}) {
  await connection();
  const { id, kind: kindRaw } = await params;
  const kind = AssessmentKind.parse(kindRaw);
  const view = await getQuizBuilderView(id, kind);

  const clientKey = [
    view.assessment?.id ?? "none",
    ...(view.assessment?.questions.map((q) => q.id) ?? []),
  ].join("-");

  return (
    <LessonWorkspace lesson={view.lesson} step={kind}>
      <QuizBuilderClient key={clientKey} view={view} />
    </LessonWorkspace>
  );
}
