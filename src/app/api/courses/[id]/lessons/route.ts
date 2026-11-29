import { NextResponse } from "next/server";
import { isDataMock, jsonError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { analyzeMaterial } from "@/lib/llm";
import { extractPdfText } from "@/lib/pdf";
import { CreateLessonFields, type CreateLessonResponse } from "@/lib/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: courseId } = await params;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Expected multipart form data", 400);
  }

  const title = String(form.get("title") ?? "");
  const objectivesRaw = String(form.get("objectives") ?? "");
  const textValue = form.get("text");
  const file = form.get("file");

  const objectives = objectivesRaw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const fields = CreateLessonFields.safeParse({
    title,
    objectives,
    text:
      typeof textValue === "string" && textValue.length > 0
        ? textValue
        : undefined,
  });

  if (!fields.success) {
    return jsonError(fields.error.issues[0]?.message ?? "Invalid fields", 400);
  }

  const hasFile = file instanceof File && file.size > 0;
  if (!fields.data.text && !hasFile) {
    return jsonError("Provide either text or a PDF file", 400);
  }

  if (isDataMock()) {
    const body: CreateLessonResponse = { lessonId: "lesson-stub" };
    return NextResponse.json(body);
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { lessons: { select: { order: true } } },
  });
  if (!course) return jsonError("Course not found", 404);

  let rawText = fields.data.text ?? "";
  if (hasFile && file instanceof File) {
    rawText = await extractPdfText(await file.arrayBuffer());
  }

  const analysis = await analyzeMaterial(rawText, fields.data.objectives);
  const nextOrder =
    course.lessons.reduce((max, l) => Math.max(max, l.order), 0) + 1;

  const lesson = await prisma.$transaction(
    async (tx) => {
      const created = await tx.lesson.create({
        data: {
          courseId,
          order: nextOrder,
          title: fields.data.title,
          objectives: fields.data.objectives,
          rawText,
        },
      });

      const conceptIds = new Map<string, string>();
      for (const concept of analysis.concepts) {
        const row = await tx.concept.create({
          data: {
            lessonId: created.id,
            name: concept.name,
            kind: concept.kind,
          },
        });
        conceptIds.set(concept.name, row.id);
      }

      let order = 1;
      for (const section of analysis.sections) {
        const sectionRow = await tx.section.create({
          data: {
            lessonId: created.id,
            order,
            title: section.title,
            text: section.text,
          },
        });
        order += 1;

        const linkedIds = [
          ...new Set(
            [...section.teaches, ...section.reliesOn]
              .map((name) => conceptIds.get(name))
              .filter((id): id is string => Boolean(id)),
          ),
        ];
        for (const conceptId of linkedIds) {
          await tx.sectionConcept.create({
            data: { sectionId: sectionRow.id, conceptId },
          });
        }

        for (const finding of section.findings) {
          await tx.finding.create({
            data: {
              sectionId: sectionRow.id,
              type: finding.type,
              severity: finding.severity,
              explanation: finding.explanation,
              suggestion: finding.suggestion,
            },
          });
        }
      }

      return created;
    },
    { timeout: 60_000 },
  );

  const body: CreateLessonResponse = { lessonId: lesson.id };
  return NextResponse.json(body);
}
