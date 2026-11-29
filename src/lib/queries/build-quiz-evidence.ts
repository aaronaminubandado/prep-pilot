import type { Prisma } from "@/generated/prisma/client";
import type {
  AnswerRecord,
  Question,
  QuestionOption,
  QuizEvidence,
  StudentRef,
} from "@/lib/schemas";

type AssessmentWithRelations = Prisma.AssessmentGetPayload<{
  include: {
    questions: { include: { concept: true; responses: true } };
    lesson: {
      include: {
        course: { include: { students: true } };
      };
    };
  };
}>;

export function buildQuizEvidence(
  assessment: AssessmentWithRelations,
): QuizEvidence {
  const roster: StudentRef[] = assessment.lesson.course.students.map((s) => ({
    id: s.id,
    studentCode: s.studentCode,
    name: s.name,
    email: s.email,
  }));

  const conceptMap = new Map<
    string,
    { id: string; name: string; kind: "prerequisite" | "objective" }
  >();
  const questions: Question[] = assessment.questions.map((q) => {
    conceptMap.set(q.concept.id, {
      id: q.concept.id,
      name: q.concept.name,
      kind: q.concept.kind,
    });
    return {
      id: q.id,
      conceptId: q.conceptId,
      conceptName: q.concept.name,
      prompt: q.prompt,
      options: q.options as QuestionOption[],
      correctIndex: q.correctIndex,
    };
  });

  const answers: AnswerRecord[] = assessment.questions.flatMap((q) =>
    q.responses.map((r) => ({
      studentId: r.studentId,
      questionId: r.questionId,
      selectedIndex: r.selectedIndex,
      correct: r.correct,
    })),
  );

  return {
    kind: assessment.kind,
    roster,
    concepts: [...conceptMap.values()],
    questions,
    answers,
  };
}
