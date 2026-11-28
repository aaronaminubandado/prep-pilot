import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import {
  buildClassStats,
  computeActualDifficulty,
  computeDifficultyComparisons,
  computeMisconceptions,
  computeParticipation,
  computePredictedDifficulty,
  computePrePostChange,
  selectWeakPrerequisites,
} from "@/lib/analytics";
import { prisma } from "@/lib/db";
import { generatePostInsights, generatePreInsights } from "@/lib/llm";
import { buildQuizEvidence } from "@/lib/queries/build-quiz-evidence";
import {
  GenerateInsightsRequest,
  LlmAnalysis,
  type GenerateInsightsResponse,
} from "@/lib/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: lessonId } = await params;
  const parsed = await parseJsonBody(request, GenerateInsightsRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: GenerateInsightsResponse =
      parsed.data.phase === "pre"
        ? {
            phase: "pre",
            recommendations: {
              basedOnResponses: 22,
              items: [
                {
                  targetKind: "concept",
                  target: "Nested loops",
                  action:
                    "Recap nested loops with one short array walk-through.",
                  evidence: "9 of 22 have a gap in Nested loops",
                },
                {
                  targetKind: "section",
                  target: "Bubble sort walk-through",
                  action: "Slow the first pass and name each swap out loud.",
                  evidence: "Severity 3 finding still open in that section",
                },
                {
                  targetKind: "group",
                  target: "Needs support",
                  action:
                    "Start with a pair activity on indexing before sorting.",
                  evidence: "4 of 22 in Needs support",
                },
              ],
            },
          }
        : {
            phase: "post",
            notes: {
              basedOnResponses: 20,
              items: [
                {
                  conceptName: "Bubble sort",
                  likelyCause:
                    "Students still confuse a pass with a full sort.",
                  change:
                    "Carry a one-pass vs full-sort warm-up into next lesson.",
                },
              ],
            },
          };
    return NextResponse.json(body);
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      concepts: true,
      sections: {
        include: { findings: true, concepts: { include: { concept: true } } },
      },
    },
  });
  if (!lesson) return jsonError("Lesson not found", 404);

  const include = {
    questions: { include: { concept: true, responses: true } },
    lesson: { include: { course: { include: { students: true } } } },
  } as const;

  if (parsed.data.phase === "pre") {
    const pre = await prisma.assessment.findUnique({
      where: { lessonId_kind: { lessonId, kind: "pre" } },
      include,
    });
    if (!pre) return jsonError("Pre-quiz not found", 404);
    const evidence = buildQuizEvidence(pre);
    const classStats = buildClassStats(evidence);
    const analysis: LlmAnalysis = {
      concepts: lesson.concepts.map((c) => ({
        name: c.name,
        kind: c.kind,
      })),
      sections: lesson.sections.map((s) => ({
        title: s.title,
        text: s.text,
        teaches: s.concepts
          .filter((sc) => sc.concept.kind === "objective")
          .map((sc) => sc.concept.name),
        reliesOn: s.concepts
          .filter((sc) => sc.concept.kind === "prerequisite")
          .map((sc) => sc.concept.name),
        findings: s.findings.map((f) => ({
          type: f.type,
          severity: f.severity as 1 | 2 | 3,
          explanation: f.explanation,
          suggestion: f.suggestion,
        })),
      })),
    };
    const llm = await generatePreInsights(analysis, classStats);
    const sectionTitles = new Set(analysis.sections.map((s) => s.title));
    const conceptNames = new Set(analysis.concepts.map((c) => c.name));
    const items = llm.recommendations.filter((item) => {
      if (item.targetKind === "section") return sectionTitles.has(item.target);
      if (item.targetKind === "concept") return conceptNames.has(item.target);
      return true;
    });
    const basedOnResponses = computeParticipation(evidence).answered;
    await prisma.insight.upsert({
      where: { lessonId_phase: { lessonId, phase: "pre" } },
      create: {
        lessonId,
        phase: "pre",
        payload: { recommendations: items },
        responseCount: basedOnResponses,
      },
      update: {
        payload: { recommendations: items },
        responseCount: basedOnResponses,
      },
    });
    const body: GenerateInsightsResponse = {
      phase: "pre",
      recommendations: { items, basedOnResponses },
    };
    return NextResponse.json(body);
  }

  const pre = await prisma.assessment.findUnique({
    where: { lessonId_kind: { lessonId, kind: "pre" } },
    include,
  });
  const post = await prisma.assessment.findUnique({
    where: { lessonId_kind: { lessonId, kind: "post" } },
    include,
  });
  if (!pre || !post) return jsonError("Pre and post quizzes required", 400);

  const preEvidence = buildQuizEvidence(pre);
  const postEvidence = buildQuizEvidence(post);
  const sectionEvidence = lesson.sections.map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
    teaches: s.concepts
      .filter((sc) => sc.concept.kind === "objective")
      .map((sc) => sc.conceptId),
    reliesOn: s.concepts
      .filter((sc) => sc.concept.kind === "prerequisite")
      .map((sc) => sc.conceptId),
    findings: s.findings.map((f) => ({
      severity: f.severity as 1 | 2 | 3,
      teacherStatus: f.teacherStatus,
    })),
  }));
  const objectives = lesson.concepts
    .filter((c) => c.kind === "objective")
    .map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind as "objective" | "prerequisite",
    }));
  const predicted = computePredictedDifficulty(
    sectionEvidence,
    objectives,
    preEvidence,
  );
  const actual = computeActualDifficulty({
    ...postEvidence,
    concepts: postEvidence.concepts.filter((c) => c.kind === "objective"),
  });
  void computeDifficultyComparisons(predicted, actual);
  const weak = selectWeakPrerequisites(preEvidence);
  const prePost = computePrePostChange(preEvidence, postEvidence, weak);
  const misconceptions = computeMisconceptions(postEvidence);
  const llm = await generatePostInsights(
    predicted,
    actual,
    prePost,
    misconceptions,
  );
  const basedOnResponses = computeParticipation(postEvidence).answered;
  await prisma.insight.upsert({
    where: { lessonId_phase: { lessonId, phase: "post" } },
    create: {
      lessonId,
      phase: "post",
      payload: { notes: llm.notes },
      responseCount: basedOnResponses,
    },
    update: {
      payload: { notes: llm.notes },
      responseCount: basedOnResponses,
    },
  });
  const body: GenerateInsightsResponse = {
    phase: "post",
    notes: { items: llm.notes, basedOnResponses },
  };
  return NextResponse.json(body);
}
