import { StudentQuizFlow } from "@/components/student-quiz-flow";
import { getStudentQuiz } from "@/lib/queries";

export default async function StudentQuizPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  const { assessmentId } = await params;
  const view = await getStudentQuiz(assessmentId);

  return <StudentQuizFlow view={view} />;
}
