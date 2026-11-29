import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { computeParticipation, selectWeakPrerequisites } from "@/lib/analytics";
import { prisma } from "@/lib/db";
import { generateAssessment } from "@/lib/llm";
import { buildQuizEvidence } from "@/lib/queries/build-quiz-evidence";
import {
  GenerateAssessmentRequest,
  type GenerateAssessmentResponse,
  type QuestionOption,
} from "@/lib/schemas";

type ConceptRow = {
  id: string;
  lessonId: string;
  name: string;
  kind: "prerequisite" | "objective";
};

type LlmQuestion = {
  conceptName: string;
  prompt: string;
  options: QuestionOption[];
  correctIndex: number;
};

function normalizeConcept(name: string): string {
  return name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Map LLM questions onto DB concepts even when names differ slightly. */
function questionsForConcepts(
  questions: LlmQuestion[],
  concepts: ConceptRow[],
): {
  conceptId: string;
  prompt: string;
  options: QuestionOption[];
  correctIndex: number;
}[] {
  const used = new Set<number>();
  const out: {
    conceptId: string;
    prompt: string;
    options: QuestionOption[];
    correctIndex: number;
  }[] = [];

  for (const concept of concepts) {
    const exact = questions
      .map((q, index) => ({ q, index }))
      .filter(
        ({ q, index }) =>
          !used.has(index) &&
          q.conceptName.trim().toLowerCase() ===
            concept.name.trim().toLowerCase(),
      );

    const normTarget = normalizeConcept(concept.name);
    const fuzzy =
      exact.length >= 2
        ? exact
        : [
            ...exact,
            ...questions
              .map((q, index) => ({ q, index }))
              .filter(({ q, index }) => {
                if (used.has(index)) return false;
                if (exact.some((e) => e.index === index)) return false;
                const normQ = normalizeConcept(q.conceptName);
                return (
                  normQ === normTarget ||
                  normQ.includes(normTarget) ||
                  normTarget.includes(normQ)
                );
              }),
          ];

    const picked =
      fuzzy.length > 0
        ? fuzzy.slice(0, 2)
        : questions
            .map((q, index) => ({ q, index }))
            .filter(({ index }) => !used.has(index))
            .slice(0, 2);

    for (const { q, index } of picked) {
      used.add(index);
      out.push({
        conceptId: concept.id,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
      });
    }
  }

  return out;
}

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

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { concepts: true },
    });
    if (!lesson) return jsonError("Lesson not found", 404);

    let concepts: ConceptRow[] = lesson.concepts;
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

    if (concepts.length === 0) {
      return jsonError("No concepts selected for this quiz", 400);
    }

    const existing = await prisma.assessment.findUnique({
      where: { lessonId_kind: { lessonId, kind: parsed.data.kind } },
      include: {
        questions: {
          select: { _count: { select: { responses: true } } },
        },
      },
    });
    if (existing) {
      if (existing.status !== "draft") {
        return jsonError(
          `Cannot regenerate a ${parsed.data.kind}-quiz once it has been published or closed.`,
          409,
        );
      }
      const hasResponses = existing.questions.some(
        (q) => q._count.responses > 0,
      );
      if (hasResponses) {
        return jsonError(
          `Cannot regenerate a ${parsed.data.kind}-quiz that already has student responses.`,
          409,
        );
      }
    }

    const llm = await generateAssessment(
      concepts.map((c) => ({ name: c.name, kind: c.kind })),
      parsed.data.kind,
    );

    const rows = questionsForConcepts(llm.questions, concepts);
    if (rows.length === 0) {
      return jsonError("Quiz generation returned no usable questions", 502);
    }

    const created = await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.question.deleteMany({
          where: { assessmentId: existing.id },
        });
        await tx.assessment.delete({ where: { id: existing.id } });
      }
      return tx.assessment.create({
        data: {
          lessonId,
          kind: parsed.data.kind,
          status: "draft",
          questions: {
            create: rows.map((row) => ({
              conceptId: row.conceptId,
              prompt: row.prompt,
              options: row.options,
              correctIndex: row.correctIndex,
            })),
          },
        },
      });
    });

    const body: GenerateAssessmentResponse = { assessmentId: created.id };
    return NextResponse.json(body);
  } catch (error) {
    console.error("POST /api/lessons/[id]/assessments failed", error);
    const message =
      error instanceof Error ? error.message : "Could not generate assessment";
    return jsonError(message, 500);
  }
}
