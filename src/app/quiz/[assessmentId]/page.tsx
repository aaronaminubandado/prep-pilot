import { Suspense } from "react";
import { connection } from "next/server";
import { PageFallback } from "@/components/page-fallback";
import { StudentQuizFlow } from "@/components/student-quiz-flow";
import { getStudentQuiz } from "@/lib/queries";

export default function StudentQuizPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback student />}>
      <StudentQuizBody params={params} />
    </Suspense>
  );
}

async function StudentQuizBody({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  await connection();
  const { assessmentId } = await params;
  const view = await getStudentQuiz(assessmentId);

  return <StudentQuizFlow view={view} />;
}
