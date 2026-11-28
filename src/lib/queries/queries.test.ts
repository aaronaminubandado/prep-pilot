import { describe, expect, it } from "vitest";
import {
  getAnalysisView,
  getCourse,
  getCourses,
  getInsightsView,
  getQuizBuilderView,
  getResultsView,
  getStudentQuiz,
} from "@/lib/queries";

describe("query functions in DATA_MOCK mode", () => {
  it("returns fixture views", async () => {
    process.env.DATA_MOCK = "1";
    await expect(getCourses()).resolves.toMatchObject({
      courses: expect.any(Array),
    });
    await expect(getCourse("course-algorithms")).resolves.toMatchObject({
      id: "course-algorithms",
    });
    await expect(getAnalysisView("lesson-sorting")).resolves.toMatchObject({
      lesson: expect.objectContaining({ id: "lesson-sorting" }),
    });
    await expect(
      getQuizBuilderView("lesson-sorting", "pre"),
    ).resolves.toMatchObject({ kind: "pre" });
    await expect(getInsightsView("lesson-sorting")).resolves.toMatchObject({
      participation: expect.any(Object),
    });
    await expect(getResultsView("lesson-sorting")).resolves.toMatchObject({
      comparisons: expect.any(Array),
    });
    await expect(getStudentQuiz("assessment-pre")).resolves.toMatchObject({
      questions: expect.any(Array),
    });
  });
});
