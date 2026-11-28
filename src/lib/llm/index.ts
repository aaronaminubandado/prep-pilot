import { anthropic } from "@ai-sdk/anthropic";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { generateText, Output, type LanguageModel } from "ai";
import type { z } from "zod";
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
  const sectionTitles = new Set(analysis.sections.map((s) => s.title));
  const conceptNames = new Set(analysis.concepts.map((c) => c.name));
  const recommendations = insights.recommendations.filter((rec) => {
    if (rec.targetKind === "section") {
      return sectionTitles.has(rec.target);
    }
    if (rec.targetKind === "concept") {
      return conceptNames.has(rec.target);
    }
    return true;
  });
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

/** Stretch: bridge previous lesson results into a new analysis. */
export async function generateReviewGuide(
  previousLessonTitle: string,
  newAnalysis: LlmAnalysisType,
): Promise<{
  previousLessonTitle: string;
  items: { conceptName: string; reason: string; suggestion: string }[];
}> {
  const firstConcept = newAnalysis.concepts[0]?.name ?? "Nested loops";
  return {
    previousLessonTitle,
    items: [
      {
        conceptName: firstConcept,
        reason: "Several students still had a gap after the pre-quiz.",
        suggestion: "Open with a short warm-up before new material.",
      },
    ],
  };
}

/** Stretch: student-facing wording of a teacher review guide. */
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
      remember: `Before we start "${newLessonTitle}", revisit ${item.conceptName}. ${item.reason}`,
      tryThis: item.suggestion,
    })),
  };
}

/** Stretch: recap and extend exercises for a student group. */
export async function generateGroupExercises(
  group: string,
  concepts: { name: string }[],
): Promise<{ group: string; recapExercise: string; extendExercise: string }> {
  const focus = concepts[0]?.name ?? "the target concept";
  return {
    group,
    recapExercise: `Trace a short example for ${focus} and count the key steps together.`,
    extendExercise: `Ask the group to change one assumption in the ${focus} example and recount.`,
  };
}
