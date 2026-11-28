import { NextResponse } from "next/server";
import { isDataMock, jsonError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { draftFix } from "@/lib/llm";
import type { DraftFindingResponse } from "@/lib/schemas";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (isDataMock()) {
    const body: DraftFindingResponse = {
      id,
      draft:
        "Stub draft: add a short worked example that introduces one idea at a time before combining them.",
    };
    return NextResponse.json(body);
  }

  const finding = await prisma.finding.findUnique({
    where: { id },
    include: { section: true },
  });
  if (!finding) return jsonError("Finding not found", 404);

  const result = await draftFix(
    {
      type: finding.type,
      severity: finding.severity as 1 | 2 | 3,
      explanation: finding.explanation,
      suggestion: finding.suggestion,
    },
    finding.section.text,
  );

  const updated = await prisma.finding.update({
    where: { id },
    data: { draft: result.draft, teacherStatus: "accepted" },
  });

  const body: DraftFindingResponse = {
    id: updated.id,
    draft: updated.draft,
  };
  return NextResponse.json(body);
}
