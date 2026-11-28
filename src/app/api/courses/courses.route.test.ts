import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { POST as createCourse } from "@/app/api/courses/route";
import { POST as addStudents } from "@/app/api/courses/[id]/students/route";
import { getCourse, getCourses } from "@/lib/queries";

const hasDatabase =
  !!process.env.DATABASE_URL &&
  !process.env.DATABASE_URL.includes("REGION.pooler");

describe.skipIf(!hasDatabase)(
  "courses route and queries against database",
  () => {
    const createdCourseIds: string[] = [];

    beforeAll(() => {
      process.env.DATA_MOCK = "0";
    });

    afterAll(async () => {
      for (const id of createdCourseIds) {
        await prisma.course.delete({ where: { id } }).catch(() => undefined);
      }
      await prisma.$disconnect().catch(() => undefined);
    });

    it("creates a course, lists it, adds a student, and reads the course view", async () => {
      const createRes = await createCourse(
        new Request("http://localhost/api/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: `Vitest Course ${Date.now()}` }),
        }),
      );
      expect(createRes.status).toBe(200);
      const created = (await createRes.json()) as { id: string; name: string };
      createdCourseIds.push(created.id);

      const courses = await getCourses();
      expect(courses.courses.some((c) => c.id === created.id)).toBe(true);

      const studentsRes = await addStudents(
        new Request(`http://localhost/api/courses/${created.id}/students`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: "S9001, Test Student, test.student@example.edu",
          }),
        }),
        { params: Promise.resolve({ id: created.id }) },
      );
      expect(studentsRes.status).toBe(200);
      const studentsBody = (await studentsRes.json()) as {
        added: { studentCode: string }[];
        skipped: unknown[];
      };
      expect(studentsBody.added).toHaveLength(1);
      expect(studentsBody.added[0]?.studentCode).toBe("S9001");

      const course = await getCourse(created.id);
      expect(course.id).toBe(created.id);
      expect(course.roster).toHaveLength(1);
      expect(course.roster[0]?.studentCode).toBe("S9001");
    });
  },
);
