import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { UpdateStudentRequest, type UpdatedIdResponse } from "@/lib/schemas";

/**
 * Edit a student's name or email. The student ID (studentCode) is not
 * editable here: students type it to open their quiz.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateStudentRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: UpdatedIdResponse = { id };
    return NextResponse.json(body);
  }

  const existing = await prisma.student.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return jsonError("Student not found", 404);

  await prisma.student.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
    },
  });
  const body: UpdatedIdResponse = { id };
  return NextResponse.json(body);
}
