import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { computeParticipation, selectWeakPrerequisites } from "@/lib/analytics";
import { prisma } from "@/lib/db";
import { generateAssessment } from "@/lib/llm";
import { buildQuizEvidence } from "@/lib/queries/build-quiz-evidence";
import {
  GenerateAssessmentRequest,
  type GenerateAssessmentResponse,
} from "@/lib/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: lessonId } = await params;
  const parsed = await parseJsonBody(request, GenerateAssessmentRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: GenerateAssessmentResponse = {
      assessmentId: `assessment-stub-${parsed.data.kind}`,
    };
    return NextResponse.json(body);
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { concepts: true },
  });
  if (!lesson) return jsonError("Lesson not found", 404);

  let concepts = lesson.concepts;
  if (parsed.data.kind === "pre") {
    const ids = parsed.data.conceptIds;
    concepts = concepts.filter(
      (c) =>
        c.kind === "prerequisite" &&
        (!ids || ids.length === 0 || ids.includes(c.id)),
    );
  } else {
    const pre = await prisma.assessment.findUnique({
      where: { lessonId_kind: { lessonId, kind: "pre" } },
      include: {
        questions: { include: { concept: true, responses: true } },
        lesson: { include: { course: { include: { students: true } } } },
      },
    });
    const objectives = concepts.filter((c) => c.kind === "objective");
    let weak = concepts.filter((c) => c.kind === "prerequisite").slice(0, 1);
    if (pre) {
      const evidence = buildQuizEvidence(pre);
      void computeParticipation(evidence);
      weak = selectWeakPrerequisites(evidence).map((ref) => {
        const found = concepts.find((c) => c.id === ref.id);
        return (
          found ?? {
            id: ref.id,
            lessonId,
            name: ref.name,
            kind: "prerequisite" as const,
          }
        );
      });
    }
    const byId = new Map(
      [...objectives, ...weak].map((c) => [c.id, c] as const),
    );
    concepts = [...byId.values()];
  }

  const llm = await generateAssessment(
    concepts.map((c) => ({ name: c.name, kind: c.kind })),
    parsed.data.kind,
  );

  const assessment = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.assessment.findUnique({
        where: { lessonId_kind: { lessonId, kind: parsed.data.kind } },
      });
      if (existing) {
        await tx.question.deleteMany({ where: { assessmentId: existing.id } });
        await tx.assessment.delete({ where: { id: existing.id } });
      }

      const created = await tx.assessment.create({
        data: {
          lessonId,
          kind: parsed.data.kind,
          status: "draft",
        },
      });

      for (const question of llm.questions) {
        const concept = concepts.find((c) => c.name === question.conceptName);
        if (!concept) continue;
        await tx.question.create({
          data: {
            assessmentId: created.id,
            conceptId: concept.id,
            prompt: question.prompt,
            options: question.options,
            correctIndex: question.correctIndex,
          },
        });
      }
      return created;
    },
    { timeout: 60_000 },
  );

  const body: GenerateAssessmentResponse = { assessmentId: assessment.id };
  return NextResponse.json(body);
}
