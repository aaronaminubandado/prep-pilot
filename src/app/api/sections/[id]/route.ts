import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { UpdateSectionRequest, type UpdatedIdResponse } from "@/lib/schemas";

/**
 * Edit a section's title or text. Findings are not re-run; they stay as the
 * analysis made them until the teacher edits them.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateSectionRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: UpdatedIdResponse = { id };
    return NextResponse.json(body);
  }

  const existing = await prisma.section.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return jsonError("Section not found", 404);

  await prisma.section.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.text !== undefined ? { text: parsed.data.text } : {}),
    },
  });
  const body: UpdatedIdResponse = { id };
  return NextResponse.json(body);
}
