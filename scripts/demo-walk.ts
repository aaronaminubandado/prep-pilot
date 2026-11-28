/**
 * DESIGN.md demo script against a running app (DATA_MOCK=0, LLM_MOCK=0).
 *
 *   npx tsx scripts/demo-walk.ts
 *   BASE_URL=http://localhost:3000 npx tsx scripts/demo-walk.ts
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";

async function req(
  method: string,
  path: string,
  body?: unknown,
  form?: FormData,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const init: RequestInit = { method };
  if (form) {
    init.body = form;
  } else if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, init);
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  console.log(`${method} ${path} → ${res.status}`);
  if (!res.ok) {
    console.log("  body:", JSON.stringify(json).slice(0, 400));
  }
  return { status: res.status, json };
}

function must<T>(value: T | undefined | null, label: string): T {
  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing ${label}`);
  }
  return value;
}

async function main() {
  console.log(`Demo walk against ${BASE}`);
  console.log(
    `DATA_MOCK=${process.env.DATA_MOCK} LLM_MOCK=${process.env.LLM_MOCK}`,
  );

  // 1. Create course
  const course = await req("POST", "/api/courses", {
    name: `Demo Sorting ${new Date().toISOString().slice(11, 19)}`,
  });
  const courseId = must(course.json.id as string | undefined, "courseId");

  // 2. Roster (two students for the "two phones" step)
  const roster = await req("POST", `/api/courses/${courseId}/students`, {
    text: "S001, Ada Lovelace, ada@example.com\nS002, Alan Turing, alan@example.com\nS003, Grace Hopper, grace@example.com",
  });
  if (roster.status !== 200) throw new Error("roster failed");

  // 3. New lesson with sorting text
  const lessonText = readFileSync(
    join(process.cwd(), "fixtures", "lesson", "sorting-algorithms.txt"),
    "utf8",
  );
  const form = new FormData();
  form.set("title", "Introduction to Sorting Algorithms");
  form.set(
    "objectives",
    [
      "Explain bubble sort",
      "Explain selection sort",
      "Explain insertion sort",
      "Compare algorithm efficiency",
    ].join("\n"),
  );
  form.set("text", lessonText);
  console.log("Creating lesson (live analyzeMaterial)…");
  const lesson = await req(
    "POST",
    `/api/courses/${courseId}/lessons`,
    undefined,
    form,
  );
  const lessonId = must(lesson.json.lessonId as string | undefined, "lessonId");

  // 4. Analysis view
  const analysisPage = await fetch(`${BASE}/lessons/${lessonId}/analysis`);
  console.log(`GET /lessons/${lessonId}/analysis → ${analysisPage.status}`);
  if (!analysisPage.ok) throw new Error("analysis page failed");

  // Pull findings via Prisma-backed analysis is not exposed as JSON API;
  // use generate pre-quiz path and draft via finding ids from DB through a
  // lightweight query of the page is HTML. Instead accept via seeded lookup:
  // create assessments first, then continue.

  // 5–6. Generate pre-quiz (live generateAssessment)
  console.log("Generating pre-quiz…");
  const preGen = await req("POST", `/api/lessons/${lessonId}/assessments`, {
    kind: "pre",
  });
  const preId = must(
    preGen.json.assessmentId as string | undefined,
    "pre assessmentId",
  );

  // Publish pre
  const preOpen = await req("PATCH", `/api/assessments/${preId}`, {
    status: "open",
  });
  if (preOpen.status !== 200) throw new Error("publish pre failed");

  // 7. Send link (logs without SMTP)
  const send = await req("POST", `/api/assessments/${preId}/send`);
  if (send.status !== 200) throw new Error("send failed");

  // 8. Two students identify + submit
  const quizPage = await fetch(`${BASE}/quiz/${preId}`);
  console.log(`GET /quiz/${preId} → ${quizPage.status}`);

  // Fetch questions via identify isn't enough — get builder view through HTML.
  // Use identify + submit with empty answers rejected; load question ids from
  // a direct DB-free approach: PATCH is draft-only. Query student quiz via
  // identify then we need question ids from the assessment.
  // Fall back: call identify and responses after reading assessment from
  // the open quiz by using the internal page isn't JSON.
  // Use Prisma through a tiny inline import.
  const { prisma } = await import("../src/lib/db");
  const assessment = await prisma.assessment.findUniqueOrThrow({
    where: { id: preId },
    include: { questions: true },
  });

  for (const code of ["S001", "S002"]) {
    const idRes = await req("POST", `/api/assessments/${preId}/identify`, {
      studentCode: code,
    });
    const studentId = must(
      idRes.json.studentId as string | undefined,
      `studentId ${code}`,
    );
    const answers = assessment.questions.map((q, i) => ({
      questionId: q.id,
      selectedIndex: i % 2 === 0 ? q.correctIndex : null,
    }));
    const sub = await req("POST", `/api/assessments/${preId}/responses`, {
      studentId,
      answers,
    });
    if (sub.status !== 200) throw new Error(`submit ${code} failed`);
    console.log(
      `  ${code} feedback concepts=`,
      Array.isArray(sub.json.concepts) ? sub.json.concepts.length : 0,
    );
  }

  // 9. Insights page
  const insightsPage = await fetch(`${BASE}/lessons/${lessonId}/insights`);
  console.log(`GET /lessons/${lessonId}/insights → ${insightsPage.status}`);

  // 10. Generate recommendations
  console.log("Generating pre insights…");
  const preIns = await req("POST", `/api/lessons/${lessonId}/insights`, {
    phase: "pre",
  });
  if (preIns.status !== 200) throw new Error("pre insights failed");

  // 11. Post-quiz generate + publish
  console.log("Generating post-quiz…");
  const postGen = await req("POST", `/api/lessons/${lessonId}/assessments`, {
    kind: "post",
  });
  const postId = must(
    postGen.json.assessmentId as string | undefined,
    "post assessmentId",
  );
  const postOpen = await req("PATCH", `/api/assessments/${postId}`, {
    status: "open",
  });
  if (postOpen.status !== 200) throw new Error("publish post failed");

  const postAssessment = await prisma.assessment.findUniqueOrThrow({
    where: { id: postId },
    include: { questions: true },
  });
  for (const code of ["S001", "S002"]) {
    const idRes = await req("POST", `/api/assessments/${postId}/identify`, {
      studentCode: code,
    });
    const studentId = must(
      idRes.json.studentId as string | undefined,
      `post studentId ${code}`,
    );
    const answers = postAssessment.questions.map((q) => ({
      questionId: q.id,
      selectedIndex: q.correctIndex,
    }));
    const sub = await req("POST", `/api/assessments/${postId}/responses`, {
      studentId,
      answers,
    });
    if (sub.status !== 200) throw new Error(`post submit ${code} failed`);
  }

  // 12. Results + next-lesson notes
  const resultsPage = await fetch(`${BASE}/lessons/${lessonId}/results`);
  console.log(`GET /lessons/${lessonId}/results → ${resultsPage.status}`);

  console.log("Generating post insights…");
  const postIns = await req("POST", `/api/lessons/${lessonId}/insights`, {
    phase: "post",
  });
  if (postIns.status !== 200) throw new Error("post insights failed");

  // Draft fix for one finding if any exist
  const finding = await prisma.finding.findFirst({
    where: { section: { lessonId } },
  });
  if (finding) {
    const accept = await req("PATCH", `/api/findings/${finding.id}`, {
      teacherStatus: "accepted",
    });
    if (accept.status !== 200) throw new Error("accept finding failed");
    console.log("Drafting fix…");
    const draft = await req("POST", `/api/findings/${finding.id}/draft`);
    if (draft.status !== 200) throw new Error("draft fix failed");
  } else {
    console.log("No findings to draft (skipped)");
  }

  console.log("\nDEMO WALK PASSED");
  console.log(`courseId=${courseId}`);
  console.log(`lessonId=${lessonId}`);
  console.log(`pre=${preId} post=${postId}`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("\nDEMO WALK FAILED", err);
  process.exitCode = 1;
});
