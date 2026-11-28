import type {
  ActualDifficulty,
  AnswerRecord,
  CheckIn,
  ClassStats,
  ConceptRef,
  ConceptStat,
  DifficultyBucket,
  DifficultyComparison,
  GapGroup,
  MasteryBand,
  MasteryCell,
  Misconception,
  NotYetLearned,
  Participation,
  PrePostChange,
  PredictedDifficulty,
  Question,
  QuizEvidence,
  ReadinessGroup,
  ReadinessGroupMembers,
  SectionEvidence,
  StudentRef,
  Verdict,
} from "@/lib/schemas";

/** Share correct at or above this → secure. */
export const SECURE = 0.8;

/** Share correct at or above this (below secure) → developing. */
export const DEVELOPING = 0.5;

/** Average prerequisite mastery below this → needs_support. */
export const READINESS_NEEDS_SUPPORT_MAX = 0.5;

/** Average prerequisite mastery at or above this → ready_to_extend. */
export const READINESS_READY_MIN = 0.8;

/** Gap rate at or above this qualifies a prerequisite as weak. */
export const WEAK_PREREQ_GAP_RATE = 0.25;

export const WEAK_PREREQ_MAX = 3;

/** Predicted / actual difficulty buckets. */
export const DIFFICULTY_LOW_MAX = 0.34;
export const DIFFICULTY_HIGH_MIN = 0.67;

export const MATERIAL_RISK_DIVISOR = 3;

export const PREDICTED_MATERIAL_WEIGHT = 0.5;
export const PREDICTED_CLASS_WEIGHT = 0.5;

const BUCKET_RANK: Record<DifficultyBucket, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

function studentById(roster: StudentRef[]): Map<string, StudentRef> {
  return new Map(roster.map((s) => [s.id, s]));
}

function answeringStudentIds(answers: AnswerRecord[]): Set<string> {
  return new Set(answers.map((a) => a.studentId));
}

function questionsByConcept(questions: Question[]): Map<string, Question[]> {
  const map = new Map<string, Question[]>();
  for (const q of questions) {
    const list = map.get(q.conceptId) ?? [];
    list.push(q);
    map.set(q.conceptId, list);
  }
  return map;
}

function countCorrectForConcept(
  studentId: string,
  conceptQuestionIds: Set<string>,
  answers: AnswerRecord[],
): { correct: number; total: number } {
  let correct = 0;
  let total = 0;
  for (const a of answers) {
    if (a.studentId === studentId && conceptQuestionIds.has(a.questionId)) {
      total += 1;
      if (a.correct) {
        correct += 1;
      }
    }
  }
  return { correct, total };
}

export function masteryBand(correct: number, total: number): MasteryBand {
  if (total <= 0) {
    return "gap";
  }
  const share = correct / total;
  if (share >= SECURE) {
    return "secure";
  }
  if (share >= DEVELOPING) {
    return "developing";
  }
  return "gap";
}

function difficultyBucket(score: number): DifficultyBucket {
  if (score < DIFFICULTY_LOW_MAX) {
    return "low";
  }
  if (score < DIFFICULTY_HIGH_MIN) {
    return "medium";
  }
  return "high";
}

function difficultyVerdict(
  predicted: DifficultyBucket,
  actual: DifficultyBucket,
): Verdict {
  if (predicted === actual) {
    return "confirmed";
  }
  if (BUCKET_RANK[actual] > BUCKET_RANK[predicted]) {
    return "missed";
  }
  return "overestimated";
}

function readinessGroup(avgShare: number): ReadinessGroup {
  if (avgShare < READINESS_NEEDS_SUPPORT_MAX) {
    return "needs_support";
  }
  if (avgShare < READINESS_READY_MIN) {
    return "on_track";
  }
  return "ready_to_extend";
}

function sortStudents(students: StudentRef[]): StudentRef[] {
  return [...students].sort((a, b) => a.name.localeCompare(b.name));
}

export function computeMastery(evidence: QuizEvidence): MasteryCell[] {
  const answered = answeringStudentIds(evidence.answers);
  const byConcept = questionsByConcept(evidence.questions);
  const cells: MasteryCell[] = [];

  for (const studentId of answered) {
    for (const concept of evidence.concepts) {
      const qs = byConcept.get(concept.id);
      if (!qs?.length) {
        continue;
      }
      const questionIds = new Set(qs.map((q) => q.id));
      const { correct, total } = countCorrectForConcept(
        studentId,
        questionIds,
        evidence.answers,
      );
      if (total === 0) {
        continue;
      }
      cells.push({
        studentId,
        conceptId: concept.id,
        correct,
        total,
        band: masteryBand(correct, total),
      });
    }
  }

  return cells;
}

export function computeParticipation(evidence: QuizEvidence): Participation {
  const answeredIds = answeringStudentIds(evidence.answers);
  const missing = evidence.roster.filter((s) => !answeredIds.has(s.id));
  return {
    rosterSize: evidence.roster.length,
    answered: answeredIds.size,
    missing: sortStudents(missing),
  };
}

export function computeConceptStats(evidence: QuizEvidence): ConceptStat[] {
  const mastery = computeMastery(evidence);
  const byConcept = new Map<string, MasteryCell[]>();
  for (const cell of mastery) {
    const list = byConcept.get(cell.conceptId) ?? [];
    list.push(cell);
    byConcept.set(cell.conceptId, list);
  }

  return evidence.concepts.map((concept) => {
    const cells = byConcept.get(concept.id) ?? [];
    const answered = cells.length;
    let secure = 0;
    let developing = 0;
    let gap = 0;
    for (const cell of cells) {
      if (cell.band === "secure") {
        secure += 1;
      } else if (cell.band === "developing") {
        developing += 1;
      } else {
        gap += 1;
      }
    }
    return {
      conceptId: concept.id,
      conceptName: concept.name,
      kind: concept.kind,
      answered,
      secure,
      developing,
      gap,
      gapRate: answered === 0 ? 0 : gap / answered,
    };
  });
}

export function computeReadinessGroups(
  evidence: QuizEvidence,
): ReadinessGroupMembers[] {
  const prerequisites = evidence.concepts.filter(
    (c) => c.kind === "prerequisite",
  );
  const rosterMap = studentById(evidence.roster);
  const answered = answeringStudentIds(evidence.answers);
  const byConcept = questionsByConcept(evidence.questions);

  const groups: Record<ReadinessGroup, StudentRef[]> = {
    needs_support: [],
    on_track: [],
    ready_to_extend: [],
  };

  if (prerequisites.length === 0) {
    return (Object.keys(groups) as ReadinessGroup[]).map((group) => ({
      group,
      students: [],
    }));
  }

  for (const studentId of answered) {
    const student = rosterMap.get(studentId);
    if (!student) {
      continue;
    }
    let sum = 0;
    let count = 0;
    for (const prereq of prerequisites) {
      const qs = byConcept.get(prereq.id);
      if (!qs?.length) {
        continue;
      }
      const questionIds = new Set(qs.map((q) => q.id));
      const { correct, total } = countCorrectForConcept(
        studentId,
        questionIds,
        evidence.answers,
      );
      if (total > 0) {
        sum += correct / total;
        count += 1;
      }
    }
    if (count === 0) {
      continue;
    }
    const group = readinessGroup(sum / count);
    groups[group].push(student);
  }

  return (Object.keys(groups) as ReadinessGroup[]).map((group) => ({
    group,
    students: sortStudents(groups[group]),
  }));
}

export function computeGapGroups(evidence: QuizEvidence): GapGroup[] {
  const mastery = computeMastery(evidence);
  const rosterMap = studentById(evidence.roster);
  const gapByConcept = new Map<string, Set<string>>();

  for (const cell of mastery) {
    if (cell.band !== "gap") {
      continue;
    }
    const set = gapByConcept.get(cell.conceptId) ?? new Set<string>();
    set.add(cell.studentId);
    gapByConcept.set(cell.conceptId, set);
  }

  return evidence.concepts
    .filter((c) => c.kind === "prerequisite")
    .map((concept) => {
      const studentIds = gapByConcept.get(concept.id) ?? new Set<string>();
      const students = sortStudents(
        [...studentIds]
          .map((id) => rosterMap.get(id))
          .filter((s): s is StudentRef => s !== undefined),
      );
      return {
        conceptId: concept.id,
        conceptName: concept.name,
        students,
      };
    });
}

export function computeCheckInsBefore(evidence: QuizEvidence): CheckIn[] {
  const rosterMap = studentById(evidence.roster);
  const answered = answeringStudentIds(evidence.answers);
  const mastery = computeMastery(evidence);
  const prereqIds = new Set(
    evidence.concepts.filter((c) => c.kind === "prerequisite").map((c) => c.id),
  );
  const prereqNames = new Map(
    evidence.concepts
      .filter((c) => c.kind === "prerequisite")
      .map((c) => [c.id, c.name]),
  );

  const checkIns: CheckIn[] = [];

  for (const student of evidence.roster) {
    if (!answered.has(student.id)) {
      checkIns.push({
        student,
        reason: "did_not_answer",
        conceptNames: [],
      });
    }
  }

  const gapsByStudent = new Map<string, string[]>();
  for (const cell of mastery) {
    if (cell.band !== "gap" || !prereqIds.has(cell.conceptId)) {
      continue;
    }
    const list = gapsByStudent.get(cell.studentId) ?? [];
    const name = prereqNames.get(cell.conceptId);
    if (name) {
      list.push(name);
    }
    gapsByStudent.set(cell.studentId, list);
  }

  for (const [studentId, conceptNames] of gapsByStudent) {
    if (conceptNames.length < 2) {
      continue;
    }
    const student = rosterMap.get(studentId);
    if (!student || !answered.has(studentId)) {
      continue;
    }
    checkIns.push({
      student,
      reason: "multiple_gaps",
      conceptNames: [...conceptNames].sort((a, b) => a.localeCompare(b)),
    });
  }

  return sortStudents(checkIns.map((c) => c.student)).map((student) =>
    checkIns.find((c) => c.student.id === student.id)!,
  );
}

function masteryBandForStudentConcept(
  studentId: string,
  conceptId: string,
  evidence: QuizEvidence,
): MasteryBand | null {
  const qs = questionsByConcept(evidence.questions).get(conceptId);
  if (!qs?.length) {
    return null;
  }
  const questionIds = new Set(qs.map((q) => q.id));
  const { correct, total } = countCorrectForConcept(
    studentId,
    questionIds,
    evidence.answers,
  );
  if (total === 0) {
    return null;
  }
  return masteryBand(correct, total);
}

export function computeCheckInsAfter(
  preEvidence: QuizEvidence,
  postEvidence: QuizEvidence,
): CheckIn[] {
  const rosterMap = studentById(postEvidence.roster);
  const preAnswered = answeringStudentIds(preEvidence.answers);
  const postAnswered = answeringStudentIds(postEvidence.answers);
  const retestedPrereqs = postEvidence.concepts.filter(
    (c) =>
      c.kind === "prerequisite" &&
      preEvidence.concepts.some((p) => p.id === c.id),
  );

  const checkIns: CheckIn[] = [];

  for (const studentId of postAnswered) {
    if (!preAnswered.has(studentId)) {
      continue;
    }
    const unclosed: string[] = [];
    for (const concept of retestedPrereqs) {
      const preBand = masteryBandForStudentConcept(
        studentId,
        concept.id,
        preEvidence,
      );
      const postBand = masteryBandForStudentConcept(
        studentId,
        concept.id,
        postEvidence,
      );
      if (preBand === "gap" && postBand === "gap") {
        unclosed.push(concept.name);
      }
    }
    if (unclosed.length === 0) {
      continue;
    }
    const student = rosterMap.get(studentId);
    if (!student) {
      continue;
    }
    checkIns.push({
      student,
      reason: "gap_not_closed",
      conceptNames: unclosed.sort((a, b) => a.localeCompare(b)),
    });
  }

  return sortStudents(checkIns.map((c) => c.student)).map((student) =>
    checkIns.find((c) => c.student.id === student.id)!,
  );
}

export function computePredictedDifficulty(
  sections: SectionEvidence[],
  concepts: ConceptRef[],
  preEvidence: QuizEvidence,
): PredictedDifficulty[] {
  const conceptStats = computeConceptStats(preEvidence);
  const gapRateByConcept = new Map(
    conceptStats.map((s) => [s.conceptId, s.gapRate]),
  );
  const objectives = concepts.filter((c) => c.kind === "objective");

  return objectives.map((objective) => {
    const teachingSections = sections.filter((s) =>
      s.teaches.includes(objective.id),
    );

    let maxSeverity = 0;
    for (const section of teachingSections) {
      for (const finding of section.findings) {
        if (finding.teacherStatus === "dismissed") {
          continue;
        }
        if (finding.severity > maxSeverity) {
          maxSeverity = finding.severity;
        }
      }
    }
    const materialRisk = maxSeverity / MATERIAL_RISK_DIVISOR;

    const prereqIds = new Set<string>();
    for (const section of teachingSections) {
      for (const id of section.reliesOn) {
        prereqIds.add(id);
      }
    }
    let gapSum = 0;
    let gapCount = 0;
    for (const id of prereqIds) {
      const rate = gapRateByConcept.get(id);
      if (rate !== undefined) {
        gapSum += rate;
        gapCount += 1;
      }
    }
    const classGapRate = gapCount === 0 ? 0 : gapSum / gapCount;

    const score =
      PREDICTED_MATERIAL_WEIGHT * materialRisk +
      PREDICTED_CLASS_WEIGHT * classGapRate;

    return {
      conceptId: objective.id,
      conceptName: objective.name,
      sections: teachingSections.map((s) => ({ id: s.id, title: s.title })),
      materialRisk,
      classGapRate,
      score,
      bucket: difficultyBucket(score),
    };
  });
}

export function computeActualDifficulty(
  evidence: QuizEvidence,
): ActualDifficulty[] {
  const byConcept = questionsByConcept(evidence.questions);

  return evidence.concepts
    .filter((c) => c.kind === "objective")
    .map((concept) => {
      const qs = byConcept.get(concept.id) ?? [];
      const questionIds = new Set(qs.map((q) => q.id));
      let wrong = 0;
      let total = 0;
      for (const a of evidence.answers) {
        if (!questionIds.has(a.questionId)) {
          continue;
        }
        total += 1;
        if (!a.correct) {
          wrong += 1;
        }
      }
      const wrongRate = total === 0 ? 0 : wrong / total;
      return {
        conceptId: concept.id,
        conceptName: concept.name,
        wrong,
        total,
        wrongRate,
        bucket: difficultyBucket(wrongRate),
      };
    });
}

export function computeDifficultyComparisons(
  predicted: PredictedDifficulty[],
  actual: ActualDifficulty[],
): DifficultyComparison[] {
  const actualByConcept = new Map(actual.map((a) => [a.conceptId, a]));
  return predicted
    .filter((p) => actualByConcept.has(p.conceptId))
    .map((p) => {
      const a = actualByConcept.get(p.conceptId)!;
      return {
        predicted: p,
        actual: a,
        verdict: difficultyVerdict(p.bucket, a.bucket),
      };
    });
}

export function selectWeakPrerequisites(evidence: QuizEvidence): ConceptRef[] {
  const stats = computeConceptStats(evidence);
  const prereqStats = stats.filter((s) => s.kind === "prerequisite");
  const sorted = [...prereqStats].sort((a, b) => b.gapRate - a.gapRate);
  const weak = sorted.filter((s) => s.gapRate >= WEAK_PREREQ_GAP_RATE);
  const picked = (weak.length > 0 ? weak : sorted.slice(0, 1)).slice(
    0,
    WEAK_PREREQ_MAX,
  );
  const conceptById = new Map(evidence.concepts.map((c) => [c.id, c]));
  return picked
    .map((s) => conceptById.get(s.conceptId))
    .filter((c): c is ConceptRef => c !== undefined);
}

export function computePrePostChange(
  preEvidence: QuizEvidence,
  postEvidence: QuizEvidence,
  concepts: ConceptRef[],
): PrePostChange[] {
  const bandCounts = (evidence: QuizEvidence, conceptId: string) => {
    const cells = computeMastery(evidence).filter(
      (c) => c.conceptId === conceptId,
    );
    return {
      answered: cells.length,
      secure: cells.filter((c) => c.band === "secure").length,
      developing: cells.filter((c) => c.band === "developing").length,
      gap: cells.filter((c) => c.band === "gap").length,
    };
  };

  return concepts.map((concept) => ({
    conceptId: concept.id,
    conceptName: concept.name,
    pre: bandCounts(preEvidence, concept.id),
    post: bandCounts(postEvidence, concept.id),
  }));
}

export function computeMisconceptions(evidence: QuizEvidence): Misconception[] {
  const questionById = new Map(evidence.questions.map((q) => [q.id, q]));
  const counts = new Map<
    string,
    {
      label: string;
      conceptId: string;
      conceptName: string;
      questionId: string;
      questionPrompt: string;
      count: number;
      answered: number;
    }
  >();

  const answeredPerQuestion = new Map<string, number>();
  for (const a of evidence.answers) {
    answeredPerQuestion.set(
      a.questionId,
      (answeredPerQuestion.get(a.questionId) ?? 0) + 1,
    );
  }

  for (const a of evidence.answers) {
    if (a.selectedIndex === null || a.correct) {
      continue;
    }
    const question = questionById.get(a.questionId);
    if (!question) {
      continue;
    }
    const option = question.options[a.selectedIndex];
    const label = option?.misconception ?? option?.text ?? "unknown";
    const key = `${a.questionId}:${a.selectedIndex}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, {
        label,
        conceptId: question.conceptId,
        conceptName: question.conceptName,
        questionId: question.id,
        questionPrompt: question.prompt,
        count: 1,
        answered: answeredPerQuestion.get(question.id) ?? 0,
      });
    }
  }

  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((m) => ({
      label: m.label,
      conceptId: m.conceptId,
      conceptName: m.conceptName,
      questionId: m.questionId,
      questionPrompt: m.questionPrompt,
      count: m.count,
      answered: m.answered,
    }));
}

export function computeNotYetLearned(evidence: QuizEvidence): NotYetLearned[] {
  const byConcept = questionsByConcept(evidence.questions);
  const conceptById = new Map(evidence.concepts.map((c) => [c.id, c]));

  const results: NotYetLearned[] = [];

  for (const [conceptId, qs] of byConcept) {
    const questionIds = new Set(qs.map((q) => q.id));
    let count = 0;
    let answered = 0;
    for (const a of evidence.answers) {
      if (!questionIds.has(a.questionId)) {
        continue;
      }
      answered += 1;
      if (a.selectedIndex === null) {
        count += 1;
      }
    }
    const concept = conceptById.get(conceptId);
    if (!concept) {
      continue;
    }
    if (count > 0) {
      results.push({
        conceptId,
        conceptName: concept.name,
        count,
        answered,
      });
    }
  }

  return results.sort((a, b) => b.count - a.count);
}

export function buildClassStats(evidence: QuizEvidence): ClassStats {
  const participation = computeParticipation(evidence);
  const concepts = computeConceptStats(evidence);
  const readinessGroups = computeReadinessGroups(evidence);
  const misconceptions = computeMisconceptions(evidence);
  const notYetLearned = computeNotYetLearned(evidence);

  return {
    rosterSize: participation.rosterSize,
    answered: participation.answered,
    concepts,
    readiness: readinessGroups.map((g) => ({
      group: g.group,
      count: g.students.length,
    })),
    misconceptions,
    notYetLearned,
  };
}
