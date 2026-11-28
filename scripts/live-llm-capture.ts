/**
 * Force-live capture of all LLM outputs for hand review.
 * Writes to fixtures/llm/live-review/ and reports fixture fallbacks.
 *
 *   LLM_MOCK=0 npx tsx scripts/live-llm-capture.ts
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  analyzeMaterial,
  draftFix,
  generateAssessment,
  generatePostInsights,
  generatePreInsights,
} from "../src/lib/llm";
import type {
  ActualDifficulty,
  ClassStats,
  Misconception,
  PredictedDifficulty,
  PrePostChange,
} from "../src/lib/schemas";

process.env.LLM_MOCK = "0";

const outDir = join(process.cwd(), "fixtures", "llm", "live-review");
mkdirSync(outDir, { recursive: true });

function hash(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex")
    .slice(0, 12);
}

function loadFixture(name: string): unknown {
  return JSON.parse(
    readFileSync(join(process.cwd(), "fixtures", "llm", name), "utf8"),
  );
}

function report(label: string, live: unknown, fixtureName: string): boolean {
  const fixture = loadFixture(fixtureName);
  const same = hash(live) === hash(fixture);
  console.log(
    `${label}: hash=${hash(live)} fixture=${hash(fixture)} ${same ? "FALLBACK/IDENTICAL" : "LIVE (differs)"}`,
  );
  return !same;
}

async function main() {
  console.log(
    `STRONG=${process.env.LLM_MODEL_STRONG} LIGHT=${process.env.LLM_MODEL_LIGHT}`,
  );
  console.log(
    `KEY=${process.env.GOOGLE_GENERATIVE_AI_API_KEY ? "set" : "MISSING"}`,
  );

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

  const analysis = await analyzeMaterial(text, objectives);
  writeFileSync(
    join(outDir, "analysis.json"),
    JSON.stringify(analysis, null, 2),
  );
  const analysisLive = report("analyzeMaterial", analysis, "analysis.json");

  const prereqs = analysis.concepts.filter((c) => c.kind === "prerequisite");
  const objectivesConcepts = analysis.concepts.filter(
    (c) => c.kind === "objective",
  );

  const pre = await generateAssessment(prereqs, "pre");
  writeFileSync(
    join(outDir, "assessment-pre.json"),
    JSON.stringify(pre, null, 2),
  );
  const preLive = report("generateAssessment(pre)", pre, "assessment-pre.json");

  console.log("\n--- Pre-quiz answer keys ---");
  for (const [i, q] of pre.questions.entries()) {
    const correct = q.options[q.correctIndex];
    console.log(
      `${i + 1}. [${q.conceptName}] ${q.prompt}\n   correct[${q.correctIndex}]=${correct?.text ?? "?"}`,
    );
  }

  const post = await generateAssessment(
    [...objectivesConcepts, ...prereqs.slice(0, 1)],
    "post",
  );
  writeFileSync(
    join(outDir, "assessment-post.json"),
    JSON.stringify(post, null, 2),
  );
  const postLive = report(
    "generateAssessment(post)",
    post,
    "assessment-post.json",
  );

  console.log("\n--- Post-quiz answer keys ---");
  for (const [i, q] of post.questions.entries()) {
    const correct = q.options[q.correctIndex];
    console.log(
      `${i + 1}. [${q.conceptName}] ${q.prompt}\n   correct[${q.correctIndex}]=${correct?.text ?? "?"}`,
    );
  }

  const findingHost = analysis.sections.find((s) => s.findings.length > 0);
  const finding = findingHost?.findings[0];
  if (!finding || !findingHost) {
    throw new Error("No finding to draft");
  }
  const draft = await draftFix(
    {
      type: finding.type,
      severity: finding.severity,
      explanation: finding.explanation,
      suggestion: finding.suggestion,
    },
    findingHost.text,
  );
  writeFileSync(join(outDir, "draft-fix.json"), JSON.stringify(draft, null, 2));
  const draftLive = report("draftFix", draft, "draft-fix.json");

  const classStats: ClassStats = {
    rosterSize: 24,
    answered: 18,
    concepts: analysis.concepts.map((c) => ({
      conceptId: c.name,
      conceptName: c.name,
      kind: c.kind,
      answered: 18,
      secure: 4,
      developing: 6,
      gap: 8,
      gapRate: 8 / 18,
    })),
    readiness: [
      { group: "needs_support", count: 8 },
      { group: "on_track", count: 10 },
      { group: "ready_to_extend", count: 0 },
    ],
    misconceptions: [
      {
        label: "off-by-one",
        count: 5,
        conceptId: prereqs[0]?.name ?? "x",
        conceptName: prereqs[0]?.name ?? "Arrays",
        questionId: "q1",
        questionPrompt: "Sample question",
        answered: 18,
      },
    ],
    notYetLearned: [],
  };

  const preInsights = await generatePreInsights(analysis, classStats);
  writeFileSync(
    join(outDir, "pre-insights.json"),
    JSON.stringify(preInsights, null, 2),
  );
  const preInsLive = report(
    "generatePreInsights",
    preInsights,
    "pre-insights.json",
  );

  const predicted: PredictedDifficulty[] = objectivesConcepts.map((c) => ({
    conceptId: c.name,
    conceptName: c.name,
    sections: [{ id: "s1", title: analysis.sections[0]?.title ?? "Section" }],
    materialRisk: 0.6,
    classGapRate: 0.4,
    score: 0.5,
    bucket: "high" as const,
  }));
  const actual: ActualDifficulty[] = objectivesConcepts.map((c) => ({
    conceptId: c.name,
    conceptName: c.name,
    wrong: 8,
    total: 18,
    wrongRate: 8 / 18,
    bucket: "high" as const,
  }));
  const prePost: PrePostChange[] = prereqs.slice(0, 1).map((c) => ({
    conceptId: c.name,
    conceptName: c.name,
    pre: { answered: 18, secure: 4, developing: 6, gap: 8 },
    post: { answered: 18, secure: 6, developing: 6, gap: 6 },
  }));
  const misconceptions: Misconception[] = [
    {
      label: "off-by-one",
      count: 5,
      conceptId: prereqs[0]?.name ?? "x",
      conceptName: prereqs[0]?.name ?? "Arrays",
      questionId: "q1",
      questionPrompt: "Sample question",
      answered: 18,
    },
  ];

  const postInsights = await generatePostInsights(
    predicted,
    actual,
    prePost,
    misconceptions,
  );
  writeFileSync(
    join(outDir, "post-insights.json"),
    JSON.stringify(postInsights, null, 2),
  );
  const postInsLive = report(
    "generatePostInsights",
    postInsights,
    "post-insights.json",
  );

  const liveCount = [
    analysisLive,
    preLive,
    postLive,
    draftLive,
    preInsLive,
    postInsLive,
  ].filter(Boolean).length;

  console.log(`\nLive (non-fixture) functions: ${liveCount}/6`);
  console.log(`Wrote ${outDir}`);
  if (liveCount === 0) {
    console.error(
      "All outputs matched fixtures — live calls are likely failing and falling back.",
    );
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
