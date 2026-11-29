import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import * as s from "./schemas";

/**
 * Contract test: every JSON file under fixtures/ must be listed here and must
 * parse against its schema. Add a line when you add a fixture file.
 */
const fixtureSchemas: Record<string, z.ZodType> = {
  // One per screen. Returned by the query functions when DATA_MOCK=1.
  "views/courses.json": s.CoursesView,
  "views/course.json": s.CourseView,
  "views/analysis.json": s.AnalysisView,
  "views/quiz-builder-pre.json": s.QuizBuilderView,
  "views/quiz-builder-post.json": s.QuizBuilderView,
  "views/insights.json": s.InsightsView,
  "views/results.json": s.ResultsView,
  "views/student-quiz.json": s.StudentQuizView,
  "views/lesson-brief.json": s.LessonBriefView,
  "views/student-handout.json": s.StudentHandout,
  // One per LLM function. Returned when LLM_MOCK=1.
  "llm/analysis.json": s.LlmAnalysis,
  "llm/draft-fix.json": s.LlmDraftFix,
  "llm/assessment-pre.json": s.LlmAssessment,
  "llm/assessment-post.json": s.LlmAssessment,
  "llm/pre-insights.json": s.LlmPreInsights,
  "llm/post-insights.json": s.LlmPostInsights,
};

const fixturesDir = join(process.cwd(), "fixtures");

function listJsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listJsonFiles(path);
    return entry.name.endsWith(".json") ? [path] : [];
  });
}

const fixtureFiles = listJsonFiles(fixturesDir).map((path) =>
  relative(fixturesDir, path).split("\\").join("/"),
);

describe("fixtures match the contract", () => {
  it("lists a schema for every fixture file", () => {
    const unlisted = fixtureFiles.filter((file) => !(file in fixtureSchemas));
    expect(unlisted).toEqual([]);
  });

  it.each(fixtureFiles.filter((file) => file in fixtureSchemas))(
    "%s parses",
    (file) => {
      const json = JSON.parse(readFileSync(join(fixturesDir, file), "utf8"));
      const result = fixtureSchemas[file].safeParse(json);
      expect(result.error?.issues ?? []).toEqual([]);
    },
  );
});

describe("contract rules", () => {
  const option = (text: string, wrong: boolean) => ({
    text,
    misconception: wrong ? "confuses index with value" : null,
    explanation: wrong ? "An index is a position, not the item stored." : null,
  });

  it("rejects an answer key that points outside the options", () => {
    const question = {
      id: "q1",
      conceptId: "c1",
      conceptName: "Arrays and indexing",
      prompt: "What is the index of the first item?",
      options: [option("0", false), option("1", true)],
      correctIndex: 2,
    };
    expect(s.Question.safeParse(question).success).toBe(false);
    expect(s.Question.safeParse({ ...question, correctIndex: 0 }).success).toBe(
      true,
    );
  });

  it('accepts null as "I don\'t know"', () => {
    const body = {
      studentId: "s1",
      answers: [
        { questionId: "q1", selectedIndex: null },
        { questionId: "q2", selectedIndex: 1 },
      ],
    };
    expect(s.SubmitResponsesRequest.safeParse(body).success).toBe(true);
  });

  it("only lets a finding be accepted or dismissed", () => {
    expect(
      s.UpdateFindingRequest.safeParse({ teacherStatus: "accepted" }).success,
    ).toBe(true);
    expect(
      s.UpdateFindingRequest.safeParse({ teacherStatus: "open" }).success,
    ).toBe(false);
  });

  it("accepts a finding edit that changes only the wording", () => {
    expect(
      s.UpdateFindingRequest.safeParse({
        explanation: "Students mix up indexes.",
      }).success,
    ).toBe(true);
    expect(
      s.UpdateFindingRequest.safeParse({ suggestion: "Show an example." })
        .success,
    ).toBe(true);
    expect(s.UpdateFindingRequest.safeParse({}).success).toBe(false);
    expect(
      s.UpdateFindingRequest.safeParse({ explanation: "   " }).success,
    ).toBe(false);
  });

  it("rejects empty or unchanged-but-blank edits to names and text", () => {
    expect(s.UpdateCourseRequest.safeParse({ name: "  " }).success).toBe(false);
    expect(s.UpdateCourseRequest.safeParse({ name: " CNG 311 " }).success).toBe(
      true,
    );
    expect(s.UpdateLessonRequest.safeParse({}).success).toBe(false);
    expect(s.UpdateLessonRequest.safeParse({ objectives: [] }).success).toBe(
      false,
    );
    expect(
      s.UpdateStudentRequest.safeParse({ email: "not-an-email" }).success,
    ).toBe(false);
    expect(
      s.UpdateStudentRequest.safeParse({ name: "Ada Lovelace" }).success,
    ).toBe(true);
    expect(s.UpdateSectionRequest.safeParse({ text: "" }).success).toBe(false);
    expect(s.UpdateSectionRequest.safeParse({ title: "Heaps" }).success).toBe(
      true,
    );
    expect(s.UpdateConceptRequest.safeParse({ name: "" }).success).toBe(false);
  });

  it("tells the two insight responses apart by phase", () => {
    const pre = {
      phase: "pre",
      recommendations: { items: [], basedOnResponses: 18 },
    };
    const mixed = { phase: "post", recommendations: pre.recommendations };
    expect(s.GenerateInsightsResponse.safeParse(pre).success).toBe(true);
    expect(s.GenerateInsightsResponse.safeParse(mixed).success).toBe(false);
  });
});
