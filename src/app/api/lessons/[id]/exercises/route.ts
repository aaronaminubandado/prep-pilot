import { NextResponse } from "next/server";
import { z } from "zod";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { generateGroupExercises } from "@/lib/llm";
import { loadViewFixture } from "@/lib/queries/load-fixture";
import { AnalysisView } from "@/lib/schemas";

/** Stretch: group exercises for a readiness or gap group. */
const RequestSchema = z.object({
  group: z.string().min(1),
  conceptIds: z.array(z.string()).min(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, RequestSchema);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const analysis = await loadViewFixture("analysis.json", AnalysisView);
    const idSet = new Set(parsed.data.conceptIds);
    const concepts = analysis.concepts
      .filter((c) => idSet.has(c.id))
      .map((c) => ({ name: c.name }));
    const result = await generateGroupExercises(
      parsed.data.group,
      concepts.length > 0 ? concepts : [{ name: "Nested loops" }],
    );
    return NextResponse.json(result);
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { concepts: true },
  });
  if (!lesson) return jsonError("Lesson not found", 404);

  const idSet = new Set(parsed.data.conceptIds);
  const selectedConcepts = lesson.concepts
    .filter((c) => idSet.has(c.id))
    .map((c) => ({ name: c.name }));
  const concepts =
    selectedConcepts.length > 0
      ? selectedConcepts
      : lesson.concepts
          .filter((c) => c.kind === "prerequisite")
          .slice(0, 1)
          .map((c) => ({ name: c.name }));

  if (concepts.length === 0) {
    return jsonError("No concepts found for this lesson", 400);
  }

  const result = await generateGroupExercises(parsed.data.group, concepts);
  return NextResponse.json(result);
}

export async function GET() {
  return jsonError("Use POST to generate group exercises", 405);
}
