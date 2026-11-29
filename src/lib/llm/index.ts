import { anthropic } from "@ai-sdk/anthropic";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import {
  LlmAnalysis,
  LlmAssessment,
  LlmDraftFix,
  LlmPreInsights,
  LlmPostInsights,
  type AssessmentKind,
  type ClassStats,
  type FindingType,
  type LlmAnalysis as LlmAnalysisType,
  type LlmAssessment as LlmAssessmentType,
  type LlmDraftFix as LlmDraftFixType,
  type LlmPreInsights as LlmPreInsightsType,
  type LlmPostInsights as LlmPostInsightsType,
  type ActualDifficulty,
  type Misconception,
  type PrePostChange,
  type PredictedDifficulty,
  type Severity,
} from "@/lib/schemas";
import { LLM_MODEL_LIGHT, LLM_MODEL_STRONG, type LlmModelRef } from "./models";

function isLlmMock(): boolean {
  const value = process.env.LLM_MOCK;
  return value === undefined || value === "1" || value === "true";
}

function loadLlmFixture<T>(filename: string, schema: z.ZodType<T>): T {
  const path = join(process.cwd(), "fixtures", "llm", filename);
  const json = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return schema.parse(json);
}

function resolveModel(ref: LlmModelRef): LanguageModel {
  switch (ref.provider) {
    case "google":
      return google(ref.modelId);
    case "anthropic":
      return anthropic(ref.modelId);
    case "openai":
      return openai(ref.modelId);
    default: {
      const _exhaustive: never = ref.provider;
      throw new Error(`Unknown provider: ${String(_exhaustive)}`);
    }
  }
}

const LLM_ATTEMPT_TIMEOUT_MS = 90_000;

async function callWithSchema<T>(
  ref: LlmModelRef,
  schema: z.ZodType<T>,
  prompt: string,
): Promise<T> {
  const model = resolveModel(ref);
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { output } = await generateText({
        model,
        prompt,
        output: Output.object({ schema }),
        abortSignal: AbortSignal.timeout(LLM_ATTEMPT_TIMEOUT_MS),
      });
      return schema.parse(output);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function callOrMock<T>(
  filename: string,
  schema: z.ZodType<T>,
  ref: LlmModelRef,
  prompt: string,
): Promise<T> {
  if (isLlmMock()) {
    return loadLlmFixture(filename, schema);
  }
  try {
    return await callWithSchema(ref, schema, prompt);
  } catch (error) {
    if (process.env.LLM_DEBUG === "1") {
      console.error(`[llm] ${filename} live call failed; using fixture`, error);
    }
    return loadLlmFixture(filename, schema);
  }
}

export async function analyzeMaterial(
  text: string,
  objectives: string[],
): Promise<LlmAnalysisType> {
  const prompt = [
    "Analyse this lesson material for a secondary-school class.",
    "Return sections in reading order, concepts (prerequisite or objective),",
    "which concepts each section teaches or relies on, and instructional risk findings.",
    `Learning objectives:\n${objectives.map((o) => `- ${o}`).join("\n")}`,
    `Lesson text:\n${text}`,
  ].join("\n\n");
  return callOrMock("analysis.json", LlmAnalysis, LLM_MODEL_STRONG(), prompt);
}

export type DraftFixFinding = {
  type: FindingType;
  severity: Severity;
  explanation: string;
  suggestion: string;
};

export async function draftFix(
  finding: DraftFixFinding,
  sectionText: string,
): Promise<LlmDraftFixType> {
  const prompt = [
    "Draft a teacher-ready fix (example, recap or rewrite) for one accepted finding.",
    `Finding type: ${finding.type}`,
    `Severity: ${finding.severity}`,
    `Why it is hard: ${finding.explanation}`,
    `Suggested change: ${finding.suggestion}`,
    `Section text:\n${sectionText}`,
  ].join("\n\n");
  return callOrMock("draft-fix.json", LlmDraftFix, LLM_MODEL_LIGHT(), prompt);
}

export type AssessmentConceptInput = {
  name: string;
  kind: "prerequisite" | "objective";
};

export async function generateAssessment(
  concepts: AssessmentConceptInput[],
  kind: AssessmentKind,
): Promise<LlmAssessmentType> {
  const file = kind === "pre" ? "assessment-pre.json" : "assessment-post.json";
  const prompt = [
    `Generate a ${kind}-quiz with exactly two multiple-choice questions per concept.`,
    "Each wrong option needs a short misconception label and a one-line student explanation.",
    "The correct option has null misconception and explanation.",
    `Concepts:\n${concepts.map((c) => `- ${c.name} (${c.kind})`).join("\n")}`,
  ].join("\n\n");
  return callOrMock(file, LlmAssessment, LLM_MODEL_STRONG(), prompt);
}

function filterPreInsights(
  analysis: LlmAnalysisType,
  insights: LlmPreInsightsType,
): LlmPreInsightsType {
  const sectionsByLower = new Map(
    analysis.sections.map((s) => [s.title.trim().toLowerCase(), s.title]),
  );
  const conceptsByLower = new Map(
    analysis.concepts.map((c) => [c.name.trim().toLowerCase(), c.name]),
  );

  const recommendations = insights.recommendations
    .map((rec) => {
      const key = rec.target.trim().toLowerCase();
      if (rec.targetKind === "section") {
        const canonical = sectionsByLower.get(key);
        return canonical ? { ...rec, target: canonical } : null;
      }
      if (rec.targetKind === "concept") {
        const canonical = conceptsByLower.get(key);
        return canonical ? { ...rec, target: canonical } : null;
      }
      return rec;
    })
    .filter((rec): rec is NonNullable<typeof rec> => rec !== null);

  if (recommendations.length >= 3) {
    return { recommendations: recommendations.slice(0, 5) };
  }

  // Top up with grounded group/concept/section fallbacks if LLM drifted on target names.
  const seen = new Set(
    recommendations.map((r) => `${r.targetKind}:${r.target.toLowerCase()}`),
  );
  const fallbacks: LlmPreInsightsType["recommendations"] = [
    ...analysis.concepts
      .filter((c) => c.kind === "prerequisite")
      .map((c) => ({
        targetKind: "concept" as const,
        target: c.name,
        action: `Open with a brief recap and worked trace of ${c.name} before introducing new material.`,
        evidence: `Prerequisite relied on by the lesson material`,
      })),
    ...analysis.sections.map((s) => ({
      targetKind: "section" as const,
      target: s.title,
      action: `Slow down the pace in "${s.title}" and check student understanding with a quick class example.`,
      evidence: `${s.findings.length} instructional risk finding${s.findings.length === 1 ? "" : "s"} identified in this section`,
    })),
    {
      targetKind: "group" as const,
      target: "Needs support",
      action:
        "Pair Needs support students with Ready to extend peers for the first guided example.",
      evidence: "Class readiness groups from the pre-quiz",
    },
  ];

  for (const item of fallbacks) {
    if (recommendations.length >= 3) break;
    const key = `${item.targetKind}:${item.target.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    recommendations.push(item);
  }

  return { recommendations };
}

export async function generatePreInsights(
  analysis: LlmAnalysisType,
  classStats: ClassStats,
): Promise<LlmPreInsightsType> {
  const prompt = [
    "Given the lesson analysis and class statistics, write 3 to 5 ranked recommendations.",
    "Each needs targetKind (section, group or concept), target, action and evidence with counts.",
    `Analysis JSON:\n${JSON.stringify(analysis)}`,
    `Class statistics JSON:\n${JSON.stringify(classStats)}`,
  ].join("\n\n");
  const raw = await callOrMock(
    "pre-insights.json",
    LlmPreInsights,
    LLM_MODEL_LIGHT(),
    prompt,
  );
  return filterPreInsights(analysis, raw);
}

export async function generatePostInsights(
  predicted: PredictedDifficulty[],
  actual: ActualDifficulty[],
  prePostChange: PrePostChange[],
  misconceptions: Misconception[],
): Promise<LlmPostInsightsType> {
  const prompt = [
    "Write next-lesson notes. Verdicts are already decided; explain likely causes and changes.",
    `Predicted difficulty:\n${JSON.stringify(predicted)}`,
    `Actual difficulty:\n${JSON.stringify(actual)}`,
    `Pre/post change on retested prerequisites:\n${JSON.stringify(prePostChange)}`,
    `Top misconceptions:\n${JSON.stringify(misconceptions.slice(0, 5))}`,
  ].join("\n\n");
  return callOrMock(
    "post-insights.json",
    LlmPostInsights,
    LLM_MODEL_LIGHT(),
    prompt,
  );
}

const LlmReviewGuideSchema = z.object({
  items: z
    .array(
      z.object({
        conceptName: z.string().min(1),
        reason: z.string().min(1),
        suggestion: z.string().min(1),
      }),
    )
    .min(1)
    .max(4),
});

const LlmGroupExercisesSchema = z.object({
  recapExercise: z.string().min(1),
  extendExercise: z.string().min(1),
});

export type PreviousWeakConcept = {
  conceptName: string;
  gapCount: number;
  answered: number;
};

/** Stretch: bridge previous lesson results into a new analysis. */
export async function generateReviewGuide(
  previousLessonTitle: string,
  newAnalysis: LlmAnalysisType,
  previousWeakConcepts: PreviousWeakConcept[] = [],
  previousNotes: { conceptName: string; change: string }[] = [],
): Promise<{
  previousLessonTitle: string;
  items: { conceptName: string; reason: string; suggestion: string }[];
}> {
  const prerequisites = newAnalysis.concepts
    .filter((c) => c.kind === "prerequisite")
    .map((c) => c.name);
  const fallbackNames =
    previousWeakConcepts.length > 0
      ? previousWeakConcepts.map((c) => c.conceptName)
      : prerequisites.length > 0
        ? prerequisites.slice(0, 2)
        : [newAnalysis.concepts[0]?.name ?? "Core concepts"];

  const fallback = {
    previousLessonTitle,
    items: fallbackNames.slice(0, 3).map((conceptName) => {
      const stat = previousWeakConcepts.find(
        (w) => w.conceptName.toLowerCase() === conceptName.toLowerCase(),
      );
      const note = previousNotes.find(
        (n) => n.conceptName.toLowerCase() === conceptName.toLowerCase(),
      );
      return {
        conceptName,
        reason: stat
          ? `${stat.gapCount} of ${stat.answered} students showed a gap on ${conceptName} in "${previousLessonTitle}", and this lesson builds directly on it.`
          : `This new lesson relies on ${conceptName} from "${previousLessonTitle}".`,
        suggestion:
          note?.change ??
          `Open with a 5-minute worked trace of ${conceptName} before introducing the new sections.`,
      };
    }),
  };

  if (isLlmMock()) {
    return fallback;
  }

  try {
    const prompt = [
      "Create a concise teacher review guide bridging the previous lesson into the new lesson.",
      "Do not include any student names or IDs. Include exact counts if provided in previous weak concepts.",
      `Previous lesson: ${previousLessonTitle}`,
      `Previous weak concepts (anonymized counts):\n${JSON.stringify(previousWeakConcepts)}`,
      `Previous next-lesson notes:\n${JSON.stringify(previousNotes)}`,
      `New lesson concepts:\n${JSON.stringify(newAnalysis.concepts)}`,
      `New lesson section titles:\n${newAnalysis.sections.map((s) => `- ${s.title}`).join("\n")}`,
    ].join("\n\n");
    const generated = await callWithSchema(
      LLM_MODEL_LIGHT(),
      LlmReviewGuideSchema,
      prompt,
    );
    return {
      previousLessonTitle,
      items: generated.items,
    };
  } catch (error) {
    if (process.env.LLM_DEBUG === "1") {
      console.error("[llm] generateReviewGuide failed; using fallback", error);
    }
    return fallback;
  }
}

/** Stretch: student-facing wording of a teacher review guide (no gap counts). */
export function generateStudentHandout(
  guide: {
    previousLessonTitle: string;
    items: { conceptName: string; reason: string; suggestion: string }[];
  },
  newLessonTitle: string,
): {
  previousLessonTitle: string;
  newLessonTitle: string;
  items: { conceptName: string; remember: string; tryThis: string }[];
} {
  return {
    previousLessonTitle: guide.previousLessonTitle,
    newLessonTitle,
    items: guide.items.map((item) => ({
      conceptName: item.conceptName,
      remember: `Before we start "${newLessonTitle}", take two minutes to revisit ${item.conceptName} from "${guide.previousLessonTitle}" so the new examples click right away.`,
      tryThis: item.suggestion,
    })),
  };
}

/** Stretch: recap and extend exercises for a student group. */
export async function generateGroupExercises(
  group: string,
  concepts: { name: string }[],
): Promise<{ group: string; recapExercise: string; extendExercise: string }> {
  const focusList = concepts.map((c) => c.name).filter(Boolean);
  const focus = focusList.join(", ") || "the target concept";
  const fallback = {
    group,
    recapExercise: `Pair students to trace one short example of ${focus} step by step, naming what changes on each line before checking the output.`,
    extendExercise: `Ask students to modify one assumption or edge case in the ${focus} example and predict how the number of steps changes.`,
  };

  if (isLlmMock()) {
    return fallback;
  }

  try {
    const prompt = [
      "Write two short classroom exercises (2–3 sentences each) for the given concepts:",
      "1) recapExercise: a guided warm-up for students who need support.",
      "2) extendExercise: a deeper challenge for students ready to extend.",
      `Target readiness group: ${group}`,
      `Concepts: ${focus}`,
    ].join("\n\n");
    const generated = await callWithSchema(
      LLM_MODEL_LIGHT(),
      LlmGroupExercisesSchema,
      prompt,
    );
    return {
      group,
      recapExercise: generated.recapExercise,
      extendExercise: generated.extendExercise,
    };
  } catch (error) {
    if (process.env.LLM_DEBUG === "1") {
      console.error(
        "[llm] generateGroupExercises failed; using fallback",
        error,
      );
    }
    return fallback;
  }
}
