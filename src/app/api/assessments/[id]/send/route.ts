import { NextResponse } from "next/server";
import { isDataMock, jsonError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sendQuizEmails } from "@/lib/email";
import type { SendAssessmentResponse } from "@/lib/schemas";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (isDataMock()) {
    const body: SendAssessmentResponse = { sent: 24, mode: "logged" };
    return NextResponse.json(body);
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      lesson: { include: { course: { include: { students: true } } } },
    },
  });
  if (!assessment) return jsonError("Assessment not found", 404);
  if (assessment.status === "draft") {
    return jsonError("Publish the quiz before sending", 400);
  }

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const quizUrl = `${appUrl}/quiz/${assessment.id}`;
  const result = await sendQuizEmails(
    assessment.lesson.course.students.map((student) => ({
      to: student.email,
      studentName: student.name,
      lessonTitle: assessment.lesson.title,
      quizUrl,
    })),
  );

  const body: SendAssessmentResponse = {
    sent: result.sent,
    mode: result.mode,
  };
  return NextResponse.json(body);
}
