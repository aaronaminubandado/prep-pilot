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

  const assessment = await prisma.assessment.findUnique({ where: { id } });
  if (!assessment) return jsonError("Assessment not found", 404);

  if (parsed.data.questions && assessment.status !== "draft") {
    return jsonError("Questions can only be edited while draft", 400);
  }

  await prisma.$transaction(async (tx) => {
    if (parsed.data.questions) {
      const keepIds = parsed.data.questions.map((q) => q.id);
      await tx.question.deleteMany({
        where: { assessmentId: id, id: { notIn: keepIds } },
      });
      for (const question of parsed.data.questions) {
        await tx.question.update({
          where: { id: question.id },
          data: {
            prompt: question.prompt,
            options: question.options,
            correctIndex: question.correctIndex,
          },
        });
      }
    }
    if (parsed.data.status) {
      await tx.assessment.update({
        where: { id },
        data: { status: parsed.data.status },
      });
    }
  });

  const updated = await prisma.assessment.findUniqueOrThrow({ where: { id } });
  const body: UpdateAssessmentResponse = {
    id: updated.id,
    status: updated.status,
  };
  return NextResponse.json(body);
}
