/**
 * Compare free Gemini vs a paid model on the demo sorting lesson.
 * Run: npx tsx scripts/model-check.ts
 *
 * Requires GOOGLE_GENERATIVE_AI_API_KEY (and optionally ANTHROPIC_API_KEY /
 * OPENAI_API_KEY for the paid side). With LLM_MOCK=1 this only prints fixtures.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeMaterial, generateAssessment } from "../src/lib/llm";
import { LlmAnalysis, LlmAssessment } from "../src/lib/schemas";

async function runOnce(label: string) {
  const text = readFileSync(
    join(process.cwd(), "fixtures", "lesson", "sorting-algorithms.txt"),
    "utf8",
  );
  const objectives = [
    "Explain bubble sort",
    "Explain selection sort",
    "Explain insertion sort",
    "Compare algorithm efficiency",
  ];

  console.log(`\n=== ${label}: analyzeMaterial ===`);
  const analysis = await analyzeMaterial(text, objectives);
  const parsedAnalysis = LlmAnalysis.parse(analysis);
  console.log(
    `concepts=${parsedAnalysis.concepts.length} sections=${parsedAnalysis.sections.length} findings=${parsedAnalysis.sections.reduce((n, s) => n + s.findings.length, 0)}`,
  );

  const concepts = parsedAnalysis.concepts.filter(
    (c) => c.kind === "prerequisite",
  );
  console.log(`\n=== ${label}: generateAssessment (pre) ===`);
  const assessment = await generateAssessment(concepts, "pre");
  const parsedAssessment = LlmAssessment.parse(assessment);
  console.log(`questions=${parsedAssessment.questions.length}`);
  for (const q of parsedAssessment.questions) {
    console.log(
      `- [${q.conceptName}] correctIndex=${q.correctIndex} options=${q.options.length}`,
    );
  }
}

async function main() {
  const mock = process.env.LLM_MOCK;
  console.log(`LLM_MOCK=${mock ?? "(unset → mock)"}`);
  console.log(
    `STRONG=${process.env.LLM_MODEL_STRONG} LIGHT=${process.env.LLM_MODEL_LIGHT}`,
  );

  // Pass 1: whatever the env says (usually mock fixtures).
  await runOnce("current-env");

  // Pass 2: force live free Gemini if a key is present.
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    process.env.LLM_MOCK = "0";
    process.env.LLM_MODEL_STRONG =
      process.env.LLM_MODEL_STRONG || "google:gemini-2.0-flash";
    process.env.LLM_MODEL_LIGHT =
      process.env.LLM_MODEL_LIGHT || "google:gemini-2.0-flash";
    await runOnce("live-gemini");
  } else {
    console.log(
      "\nSkipping live Gemini pass: set GOOGLE_GENERATIVE_AI_API_KEY to compare.",
    );
  }

  console.log(
    "\nRead both outputs, check every answer key by hand, then set LLM_MODEL_STRONG.",
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
