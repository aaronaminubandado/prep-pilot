import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  SubmitResponsesRequest,
  type QuestionOption,
  type SubmitResponsesResponse,
} from "@/lib/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, SubmitResponsesRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: SubmitResponsesResponse = {
      concepts: [
        {
          conceptName: "Arrays and indexing",
          correct: 1,
          total: 2,
        },
      ],
      wrongAnswers: parsed.data.answers
        .filter((a) => a.selectedIndex !== 0)
        .slice(0, 1)
        .map((a) => ({
          questionId: a.questionId,
          prompt: "Stub question",
          selected: a.selectedIndex === null ? null : "Stub choice",
          explanation:
            a.selectedIndex === null
              ? null
              : "That choice mixes up the position with the value stored there.",
        })),
    };
    return NextResponse.json(body);
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      questions: { include: { concept: true, responses: true } },
    },
  });
  if (!assessment) return jsonError("Assessment not found", 404);
  if (assessment.status !== "open") {
    return jsonError("Quiz is not open for submissions", 400);
  }

  const already = assessment.questions.some((q) =>
    q.responses.some((r) => r.studentId === parsed.data.studentId),
  );
  if (already) return jsonError("Already submitted", 409);

  const questionMap = new Map(assessment.questions.map((q) => [q.id, q]));
  await prisma.$transaction(async (tx) => {
    for (const answer of parsed.data.answers) {
      const question = questionMap.get(answer.questionId);
      if (!question) continue;
      const correct =
        answer.selectedIndex !== null &&
        answer.selectedIndex === question.correctIndex;
      await tx.response.create({
        data: {
          studentId: parsed.data.studentId,
          questionId: answer.questionId,
          selectedIndex: answer.selectedIndex,
          correct,
        },
      });
    }
  });

  const byConcept = new Map<
    string,
    { conceptName: string; correct: number; total: number }
  >();
  const wrongAnswers: SubmitResponsesResponse["wrongAnswers"] = [];

  for (const answer of parsed.data.answers) {
    const question = questionMap.get(answer.questionId);
    if (!question) continue;
    const options = question.options as QuestionOption[];
    const entry = byConcept.get(question.conceptId) ?? {
      conceptName: question.concept.name,
      correct: 0,
      total: 0,
    };
    entry.total += 1;
    const isCorrect =
      answer.selectedIndex !== null &&
      answer.selectedIndex === question.correctIndex;
    if (isCorrect) entry.correct += 1;
    else {
      wrongAnswers.push({
        questionId: question.id,
        prompt: question.prompt,
        selected:
          answer.selectedIndex === null
            ? null
            : (options[answer.selectedIndex]?.text ?? null),
        explanation:
          answer.selectedIndex === null
            ? null
            : (options[answer.selectedIndex]?.explanation ?? null),
      });
    }
    byConcept.set(question.conceptId, entry);
  }

  const body: SubmitResponsesResponse = {
    concepts: [...byConcept.values()],
    wrongAnswers,
  };
  return NextResponse.json(body);
}
