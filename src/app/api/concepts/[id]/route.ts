import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { UpdateConceptRequest, type UpdatedIdResponse } from "@/lib/schemas";

/** Rename a concept (a prerequisite or an objective). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateConceptRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: UpdatedIdResponse = { id };
    return NextResponse.json(body);
  }

  const existing = await prisma.concept.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return jsonError("Concept not found", 404);

  await prisma.concept.update({
    where: { id },
    data: { name: parsed.data.name },
  });
  const body: UpdatedIdResponse = { id };
  return NextResponse.json(body);
}
