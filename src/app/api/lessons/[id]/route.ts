import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { UpdateLessonRequest, type UpdatedIdResponse } from "@/lib/schemas";

/** Rename a lesson and/or edit its learning objectives. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateLessonRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: UpdatedIdResponse = { id };
    return NextResponse.json(body);
  }

  const existing = await prisma.lesson.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return jsonError("Lesson not found", 404);

  await prisma.lesson.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.objectives !== undefined
        ? { objectives: parsed.data.objectives }
        : {}),
    },
  });
  const body: UpdatedIdResponse = { id };
  return NextResponse.json(body);
}
