import "dotenv/config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  LlmAnalysis,
  LlmAssessment,
  type QuestionOption,
} from "../src/lib/schemas";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function loadJson<T>(
  file: string,
  schema: { parse: (v: unknown) => T },
): Promise<T> {
  const raw = JSON.parse(
    await readFile(join(process.cwd(), "fixtures", "llm", file), "utf8"),
  ) as unknown;
  return schema.parse(raw);
}

async function main() {
  const analysis = await loadJson("analysis.json", LlmAnalysis);
  const preQuiz = await loadJson("assessment-pre.json", LlmAssessment);
  const postQuiz = await loadJson("assessment-post.json", LlmAssessment);
  const rawText = await readFile(
    join(process.cwd(), "fixtures", "lesson", "sorting-algorithms.txt"),
    "utf8",
  );

  await prisma.response.deleteMany();
  await prisma.question.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.insight.deleteMany();
  await prisma.finding.deleteMany();
  await prisma.sectionConcept.deleteMany();
  await prisma.section.deleteMany();
  await prisma.concept.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.student.deleteMany();
  await prisma.course.deleteMany();

  const course = await prisma.course.create({
    data: { name: "Introduction to Algorithms" },
  });

  const students = [];
  for (let i = 1; i <= 24; i += 1) {
    const code = `S${1000 + i}`;
    students.push(
      await prisma.student.create({
        data: {
          courseId: course.id,
          studentCode: code,
          name: `Student ${i}`,
          email: `student${i}@students.example.edu`,
        },
      }),
    );
  }

  const lesson = await prisma.lesson.create({
    data: {
      courseId: course.id,
      order: 1,
      title: "Introduction to Sorting Algorithms",
      objectives: [
        "Explain bubble sort",
        "Explain selection sort",
        "Explain insertion sort",
        "Compare algorithm efficiency",
      ],
      rawText,
    },
  });

  const conceptIds = new Map<string, string>();
  for (const concept of analysis.concepts) {
    const row = await prisma.concept.create({
      data: {
        lessonId: lesson.id,
        name: concept.name,
        kind: concept.kind,
      },
    });
    conceptIds.set(concept.name, row.id);
  }

  let order = 1;
  for (const section of analysis.sections) {
    const sectionRow = await prisma.section.create({
      data: {
        lessonId: lesson.id,
        order,
        title: section.title,
        text: section.text,
      },
    });
    order += 1;
    for (const name of [...section.teaches, ...section.reliesOn]) {
      const conceptId = conceptIds.get(name);
      if (!conceptId) continue;
      await prisma.sectionConcept.create({
        data: { sectionId: sectionRow.id, conceptId },
      });
    }
    for (const finding of section.findings) {
      await prisma.finding.create({
        data: {
          sectionId: sectionRow.id,
          type: finding.type,
          severity: finding.severity,
          explanation: finding.explanation,
          suggestion: finding.suggestion,
          teacherStatus: finding.severity >= 3 ? "accepted" : "open",
        },
      });
    }
  }

  async function createAssessment(
    kind: "pre" | "post",
    quiz: LlmAssessment,
    status: "open" | "closed",
  ) {
    const assessment = await prisma.assessment.create({
      data: { lessonId: lesson.id, kind, status },
    });
    const questions = [];
    for (const q of quiz.questions) {
      const conceptId = conceptIds.get(q.conceptName);
      if (!conceptId) continue;
      questions.push(
        await prisma.question.create({
          data: {
            assessmentId: assessment.id,
            conceptId,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
          },
        }),
      );
    }
    return { assessment, questions };
  }

  const pre = await createAssessment("pre", preQuiz, "closed");
  const post = await createAssessment("post", postQuiz, "open");

  for (let i = 0; i < 22; i += 1) {
    const student = students[i]!;
    for (const question of pre.questions) {
      const options = question.options as QuestionOption[];
      const pickCorrect = i % 3 !== 0;
      const selectedIndex = pickCorrect
        ? question.correctIndex
        : (question.correctIndex + 1) % options.length;
      await prisma.response.create({
        data: {
          studentId: student.id,
          questionId: question.id,
          selectedIndex,
          correct: selectedIndex === question.correctIndex,
        },
      });
    }
  }

  for (let i = 0; i < 20; i += 1) {
    const student = students[i]!;
    for (const question of post.questions) {
      const options = question.options as QuestionOption[];
      const pickCorrect = i % 4 !== 0;
      const selectedIndex = pickCorrect
        ? question.correctIndex
        : (question.correctIndex + 1) % options.length;
      await prisma.response.create({
        data: {
          studentId: student.id,
          questionId: question.id,
          selectedIndex,
          correct: selectedIndex === question.correctIndex,
        },
      });
    }
  }

  console.log(
    `Seeded course ${course.id} lesson ${lesson.id} pre ${pre.assessment.id} post ${post.assessment.id}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
