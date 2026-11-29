import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  UpdateAssessmentRequest,
  type UpdateAssessmentResponse,
} from "@/lib/schemas";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateAssessmentRequest);
  if ("error" in parsed) return parsed.error;

  if (!parsed.data.questions && !parsed.data.status) {
    return jsonError("Provide questions and/or status", 400);
  }

  if (isDataMock()) {
    const body: UpdateAssessmentResponse = {
      id,
      status: parsed.data.status ?? "draft",
    };
    return NextResponse.json(body);
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: { questions: { select: { id: true } } },
  });
  if (!assessment) return jsonError("Assessment not found", 404);

  if (parsed.data.questions && assessment.status !== "draft") {
    return jsonError("Questions can only be edited while draft", 400);
  }

  if (parsed.data.status === "open") {
    const questionCount =
      parsed.data.questions?.length ?? assessment.questions.length;
    if (questionCount === 0) {
      return jsonError("Cannot publish a quiz with no questions", 400);
    }
  }

  if (parsed.data.questions) {
    const existingIds = new Set(assessment.questions.map((q) => q.id));
    const missing = parsed.data.questions.filter((q) => !existingIds.has(q.id));
    if (missing.length > 0) {
      return jsonError(
        "Some questions are out of date (quiz was regenerated). Refresh the page and try again.",
        409,
      );
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (parsed.data.questions) {
        const keepIds = parsed.data.questions.map((q) => q.id);
        await tx.question.deleteMany({
          where: { assessmentId: id, id: { notIn: keepIds } },
        });
        for (const question of parsed.data.questions) {
          const result = await tx.question.updateMany({
            where: { id: question.id, assessmentId: id },
            data: {
              prompt: question.prompt,
              options: question.options,
              correctIndex: question.correctIndex,
            },
          });
          if (result.count !== 1) {
            throw new Error(`Question ${question.id} could not be updated`);
          }
        }
      }
      if (parsed.data.status) {
        await tx.assessment.update({
          where: { id },
          data: { status: parsed.data.status },
        });
      }
    });
  } catch (error) {
    console.error("PATCH /api/assessments/[id] failed", error);
    const message =
      error instanceof Error ? error.message : "Could not update assessment";
    return jsonError(message, 500);
  }

  const updated = await prisma.assessment.findUniqueOrThrow({ where: { id } });
  const body: UpdateAssessmentResponse = {
    id: updated.id,
    status: updated.status,
  };
  return NextResponse.json(body);
}
