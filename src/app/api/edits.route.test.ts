import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { POST as createCourse } from "@/app/api/courses/route";
import { PATCH as patchCourse } from "@/app/api/courses/[id]/route";
import { PATCH as patchLesson } from "@/app/api/lessons/[id]/route";
import { PATCH as patchStudent } from "@/app/api/students/[id]/route";
import { PATCH as patchSection } from "@/app/api/sections/[id]/route";
import { PATCH as patchConcept } from "@/app/api/concepts/[id]/route";
import { PATCH as patchFinding } from "@/app/api/findings/[id]/route";

type Handler = (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;

function call(handler: Handler, id: string, body: unknown): Promise<Response> {
  return handler(
    new Request(`http://localhost/api/edit/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
}

// Validation and mock-mode behaviour need no database.
describe("edit routes validate input (DATA_MOCK=1)", () => {
  let previousMock: string | undefined;

  beforeAll(() => {
    previousMock = process.env.DATA_MOCK;
    process.env.DATA_MOCK = "1";
  });

  afterAll(() => {
    if (previousMock === undefined) delete process.env.DATA_MOCK;
    else process.env.DATA_MOCK = previousMock;
  });

  it("rejects an empty course name", async () => {
    const res = await call(patchCourse, "c1", { name: "   " });
    expect(res.status).toBe(400);
  });

  it("accepts a course rename in mock mode", async () => {
    const res = await call(patchCourse, "c1", { name: "Renamed course" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "c1" });
  });

  it("rejects a lesson edit with nothing to change", async () => {
    const res = await call(patchLesson, "l1", {});
    expect(res.status).toBe(400);
  });

  it("rejects a student email that is not an address", async () => {
    const res = await call(patchStudent, "s1", { email: "ada at school" });
    expect(res.status).toBe(400);
  });

  it("accepts a section title change", async () => {
    const res = await call(patchSection, "sec1", { title: "Heaps" });
    expect(res.status).toBe(200);
  });

  it("rejects a section with empty text", async () => {
    const res = await call(patchSection, "sec1", { text: "" });
    expect(res.status).toBe(400);
  });

  it("rejects a concept rename that is too long", async () => {
    const res = await call(patchConcept, "k1", { name: "x".repeat(121) });
    expect(res.status).toBe(400);
  });

  it("accepts a finding explanation without a status", async () => {
    const res = await call(patchFinding, "f1", {
      explanation: "Students confuse index and value.",
    });
    expect(res.status).toBe(200);
  });

  it("rejects a finding update that sends nothing", async () => {
    const res = await call(patchFinding, "f1", {});
    expect(res.status).toBe(400);
  });
});

// Round trip against the real database. Skipped when no database is set up.
const hasDatabase =
  !!process.env.DATABASE_URL &&
  !process.env.DATABASE_URL.includes("REGION.pooler");

describe.skipIf(!hasDatabase)("edit routes against database", () => {
  let courseId: string | undefined;

  beforeAll(() => {
    process.env.DATA_MOCK = "0";
  });

  afterAll(async () => {
    if (courseId) {
      await prisma.course
        .delete({ where: { id: courseId } })
        .catch(() => undefined);
    }
    await prisma.$disconnect().catch(() => undefined);
  });

  it("renames a course and reports 404 for an unknown course", async () => {
    const created = await createCourse(
      new Request("http://localhost/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Vitest Edit ${Date.now()}` }),
      }),
    );
    expect(created.status).toBe(200);
    courseId = ((await created.json()) as { id: string }).id;

    const renamed = await call(patchCourse, courseId, {
      name: "Vitest Renamed",
    });
    expect(renamed.status).toBe(200);

    const row = await prisma.course.findUnique({ where: { id: courseId } });
    expect(row?.name).toBe("Vitest Renamed");

    const missing = await call(patchCourse, "does-not-exist", { name: "Nope" });
    expect(missing.status).toBe(404);
  });
});
