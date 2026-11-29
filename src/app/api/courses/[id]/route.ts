import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { UpdateCourseRequest, type UpdatedIdResponse } from "@/lib/schemas";

/** Rename a course. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateCourseRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: UpdatedIdResponse = { id };
    return NextResponse.json(body);
  }

  const existing = await prisma.course.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return jsonError("Course not found", 404);

  await prisma.course.update({
    where: { id },
    data: { name: parsed.data.name },
  });
  const body: UpdatedIdResponse = { id };
  return NextResponse.json(body);
}
