import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { POST as createCourse } from "@/app/api/courses/route";
import { POST as addStudents } from "@/app/api/courses/[id]/students/route";
import { POST as createLesson } from "@/app/api/courses/[id]/lessons/route";
import { POST as generateAssessment } from "@/app/api/lessons/[id]/assessments/route";
import { PATCH as updateAssessment } from "@/app/api/assessments/[id]/route";
import { POST as identify } from "@/app/api/assessments/[id]/identify/route";
import { POST as submit } from "@/app/api/assessments/[id]/responses/route";
import { getStudentQuiz } from "@/lib/queries";

const hasDatabase =
  !!process.env.DATABASE_URL &&
  !process.env.DATABASE_URL.includes("REGION.pooler");

describe.skipIf(!hasDatabase)("lesson quiz flow against database", () => {
  let courseId = "";
  let lessonId = "";
  let assessmentId = "";
  let studentId = "";

  beforeAll(() => {
    process.env.DATA_MOCK = "0";
    process.env.LLM_MOCK = "1";
  });

  afterAll(async () => {
    if (courseId) {
      await prisma.course
        .delete({ where: { id: courseId } })
        .catch(() => undefined);
    }
    await prisma.$disconnect().catch(() => undefined);
  });

  it("creates lesson, generates pre-quiz, identifies student, submits once", async () => {
    const courseRes = await createCourse(
      new Request("http://localhost/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Quiz Flow ${Date.now()}` }),
      }),
    );
    const course = (await courseRes.json()) as { id: string };
    courseId = course.id;

    const rosterRes = await addStudents(
      new Request(`http://localhost/api/courses/${courseId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "S9101, Flow Student, flow@example.edu",
        }),
      }),
      { params: Promise.resolve({ id: courseId }) },
    );
    const roster = (await rosterRes.json()) as {
      added: { id: string }[];
    };
    studentId = roster.added[0]!.id;

    const form = new FormData();
    form.set("title", "Sorting intro");
    form.set("objectives", "Explain bubble sort\nCompare algorithm efficiency");
    form.set(
      "text",
      "Bubble sort swaps neighbours. Nested loops make it O(n squared).",
    );
    const lessonRes = await createLesson(
      new Request(`http://localhost/api/courses/${courseId}/lessons`, {
        method: "POST",
        body: form,
      }),
      { params: Promise.resolve({ id: courseId }) },
    );
    expect(lessonRes.status).toBe(200);
    const lesson = (await lessonRes.json()) as { lessonId: string };
    lessonId = lesson.lessonId;

    const assessRes = await generateAssessment(
      new Request(`http://localhost/api/lessons/${lessonId}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "pre" }),
      }),
      { params: Promise.resolve({ id: lessonId }) },
    );
    expect(assessRes.status).toBe(200);
    const assessment = (await assessRes.json()) as { assessmentId: string };
    assessmentId = assessment.assessmentId;

    const openRes = await updateAssessment(
      new Request(`http://localhost/api/assessments/${assessmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "open" }),
      }),
      { params: Promise.resolve({ id: assessmentId }) },
    );
    expect(openRes.status).toBe(200);

    const quiz = await getStudentQuiz(assessmentId);
    expect(quiz.questions.length).toBeGreaterThan(0);

    const idRes = await identify(
      new Request(`http://localhost/api/assessments/${assessmentId}/identify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode: "S9101" }),
      }),
      { params: Promise.resolve({ id: assessmentId }) },
    );
    expect(idRes.status).toBe(200);

    const submitRes = await submit(
      new Request(
        `http://localhost/api/assessments/${assessmentId}/responses`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId,
            answers: quiz.questions.map((q) => ({
              questionId: q.id,
              selectedIndex: 0,
            })),
          }),
        },
      ),
      { params: Promise.resolve({ id: assessmentId }) },
    );
    expect(submitRes.status).toBe(200);

    const second = await submit(
      new Request(
        `http://localhost/api/assessments/${assessmentId}/responses`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId,
            answers: quiz.questions.map((q) => ({
              questionId: q.id,
              selectedIndex: 0,
            })),
          }),
        },
      ),
      { params: Promise.resolve({ id: assessmentId }) },
    );
    expect(second.status).toBe(409);
  }, 60_000);
});
