import { describe, expect, it } from "vitest";
import {
  buildClassStats,
  computeCheckInsBefore,
  computeGapGroups,
  computeMastery,
  computeMisconceptions,
  computeNotYetLearned,
  computeParticipation,
  computeReadinessGroups,
  masteryBand,
  selectWeakPrerequisites,
} from "@/lib/analytics";
import type { QuizEvidence } from "@/lib/schemas";

const option = (text: string, wrong: boolean) => ({
  text,
  misconception: wrong ? "confuses index with value" : null,
  explanation: wrong ? "An index is a position, not the item stored." : null,
});

function evidence(): QuizEvidence {
  const roster = [
    { id: "s1", studentCode: "S1", name: "Ada" },
    { id: "s2", studentCode: "S2", name: "Ben" },
    { id: "s3", studentCode: "S3", name: "Cara" },
  ];
  const concepts = [
    { id: "c1", name: "Arrays", kind: "prerequisite" as const },
    { id: "c2", name: "Loops", kind: "prerequisite" as const },
  ];
  const questions = [
    {
      id: "q1",
      conceptId: "c1",
      conceptName: "Arrays",
      prompt: "Q1",
      options: [option("0", false), option("1", true)],
      correctIndex: 0,
    },
    {
      id: "q2",
      conceptId: "c1",
      conceptName: "Arrays",
      prompt: "Q2",
      options: [option("a", false), option("b", true)],
      correctIndex: 0,
    },
    {
      id: "q3",
      conceptId: "c2",
      conceptName: "Loops",
      prompt: "Q3",
      options: [option("x", false), option("y", true)],
      correctIndex: 0,
    },
    {
      id: "q4",
      conceptId: "c2",
      conceptName: "Loops",
      prompt: "Q4",
      options: [option("p", false), option("q", true)],
      correctIndex: 0,
    },
  ];
  return {
    kind: "pre",
    roster,
    concepts,
    questions,
    answers: [
      { studentId: "s1", questionId: "q1", selectedIndex: 0, correct: true },
      { studentId: "s1", questionId: "q2", selectedIndex: 0, correct: true },
      { studentId: "s1", questionId: "q3", selectedIndex: 0, correct: true },
      { studentId: "s1", questionId: "q4", selectedIndex: 0, correct: true },
      { studentId: "s2", questionId: "q1", selectedIndex: 1, correct: false },
      {
        studentId: "s2",
        questionId: "q2",
        selectedIndex: null,
        correct: false,
      },
      { studentId: "s2", questionId: "q3", selectedIndex: 1, correct: false },
      { studentId: "s2", questionId: "q4", selectedIndex: 1, correct: false },
    ],
  };
}

describe("analytics", () => {
  it("maps mastery bands from share correct", () => {
    expect(masteryBand(2, 2)).toBe("secure");
    expect(masteryBand(1, 2)).toBe("developing");
    expect(masteryBand(0, 2)).toBe("gap");
  });

  it("treats I don't know as incorrect and reports not-yet-learned", () => {
    const e = evidence();
    const mastery = computeMastery(e);
    const s2c1 = mastery.find(
      (m) => m.studentId === "s2" && m.conceptId === "c1",
    );
    expect(s2c1?.correct).toBe(0);
    expect(s2c1?.band).toBe("gap");
    const notYet = computeNotYetLearned(e);
    expect(notYet.find((n) => n.conceptId === "c1")?.count).toBe(1);
  });

  it("computes participation, readiness, gaps and check-ins", () => {
    const e = evidence();
    const participation = computeParticipation(e);
    expect(participation.answered).toBe(2);
    expect(participation.missing.map((s) => s.id)).toEqual(["s3"]);

    const readiness = computeReadinessGroups(e);
    expect(
      readiness.find((g) => g.group === "ready_to_extend")?.students[0]?.id,
    ).toBe("s1");
    expect(
      readiness.find((g) => g.group === "needs_support")?.students[0]?.id,
    ).toBe("s2");

    const gaps = computeGapGroups(e);
    expect(gaps.some((g) => g.conceptId === "c2")).toBe(true);

    const checkIns = computeCheckInsBefore(e);
    expect(checkIns.some((c) => c.reason === "did_not_answer")).toBe(true);
    expect(checkIns.some((c) => c.reason === "multiple_gaps")).toBe(true);
  });

  it("ranks misconceptions and builds ClassStats without student names", () => {
    const e = evidence();
    const misconceptions = computeMisconceptions(e);
    expect(misconceptions[0]?.label).toBe("confuses index with value");
    const stats = buildClassStats(e);
    expect(JSON.stringify(stats)).not.toContain("Ada");
    expect(JSON.stringify(stats)).not.toContain("s1");
    expect(selectWeakPrerequisites(e).length).toBeGreaterThan(0);
  });
});
