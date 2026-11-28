import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  IdentifyStudentRequest,
  type IdentifyStudentResponse,
} from "@/lib/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, IdentifyStudentRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    if (parsed.data.studentCode.toUpperCase() === "UNKNOWN") {
      return jsonError("Student ID not on the roster", 404);
    }
    const body: IdentifyStudentResponse = {
      studentId: "student-stub",
      name: "Stub Student",
      alreadySubmitted: false,
    };
    return NextResponse.json(body);
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      lesson: { include: { course: { include: { students: true } } } },
      questions: { include: { responses: true } },
    },
  });
  if (!assessment) return jsonError("Assessment not found", 404);

  const student = assessment.lesson.course.students.find(
    (s) =>
      s.studentCode.toLowerCase() === parsed.data.studentCode.toLowerCase(),
  );
  if (!student) return jsonError("Student ID not on the roster", 404);

  const alreadySubmitted = assessment.questions.some((q) =>
    q.responses.some((r) => r.studentId === student.id),
  );

  const body: IdentifyStudentResponse = {
    studentId: student.id,
    name: student.name,
    alreadySubmitted,
  };
  return NextResponse.json(body);
}
