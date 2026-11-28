import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  AddStudentsRequest,
  type AddStudentsResponse,
  type RosterStudent,
} from "@/lib/schemas";

function parseRosterLine(line: string): RosterStudent | { reason: string } {
  const parts = line.split(",").map((p) => p.trim());
  if (parts.length < 3) {
    return { reason: "Expected ID, name, email" };
  }
  const [studentCode, name, email] = parts;
  if (!studentCode || !name || !email) {
    return { reason: "Missing ID, name, or email" };
  }
  if (!email.includes("@")) {
    return { reason: "Invalid email" };
  }
  return {
    id: "pending",
    studentCode,
    name,
    email,
  };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, AddStudentsRequest);
  if ("error" in parsed) return parsed.error;

  const lines = parsed.data.text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (isDataMock()) {
    const body: AddStudentsResponse = {
      added: [
        {
          id: "student-stub",
          studentCode: "S9999",
          name: "Stub Student",
          email: "stub@students.example.edu",
        },
      ],
      skipped: [],
    };
    return NextResponse.json(body);
  }

  const course = await prisma.course.findUnique({ where: { id } });
  if (!course) return jsonError("Course not found", 404);

  const added: RosterStudent[] = [];
  const skipped: { line: string; reason: string }[] = [];

  for (const line of lines) {
    const result = parseRosterLine(line);
    if ("reason" in result) {
      skipped.push({ line, reason: result.reason });
      continue;
    }
    try {
      const student = await prisma.student.create({
        data: {
          courseId: id,
          studentCode: result.studentCode,
          name: result.name,
          email: result.email,
        },
      });
      added.push({
        id: student.id,
        studentCode: student.studentCode,
        name: student.name,
        email: student.email,
      });
    } catch {
      skipped.push({ line, reason: "Duplicate student ID for this course" });
    }
  }

  const body: AddStudentsResponse = { added, skipped };
  return NextResponse.json(body);
}
