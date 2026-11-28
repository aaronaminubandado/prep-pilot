import { NextResponse } from "next/server";
import { isDataMock, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { CreateCourseRequest, type CreateCourseResponse } from "@/lib/schemas";

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, CreateCourseRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    const body: CreateCourseResponse = {
      id: "course-stub",
      name: parsed.data.name,
    };
    return NextResponse.json(body);
  }

  const course = await prisma.course.create({
    data: { name: parsed.data.name },
  });
  const body: CreateCourseResponse = { id: course.id, name: course.name };
  return NextResponse.json(body);
}
