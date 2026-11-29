import {
  buildClassStats,
  computeCheckInsAfter,
  computeCheckInsBefore,
  computeDifficultyComparisons,
  computeActualDifficulty,
  computeGapGroups,
  computeMastery,
  computeMisconceptions,
  computeNotYetLearned,
  computeParticipation,
  computePredictedDifficulty,
  computePrePostChange,
  computeReadinessGroups,
  computeConceptStats,
  selectWeakPrerequisites,
} from "@/lib/analytics";
import { prisma } from "@/lib/db";
import { deriveLessonStatus } from "@/lib/lesson-status";
import { generateReviewGuide, generateStudentHandout } from "@/lib/llm";
import {
  AnalysisView,
  AssessmentKind,
  CourseView,
  CoursesView,
  InsightsView,
  LessonBriefView,
  QuizBuilderView,
  ResultsView,
  ReviewGuide,
  StudentHandout,
  StudentQuizView,
  type AnalysisView as AnalysisViewType,
  type AssessmentKind as AssessmentKindType,
  type CourseView as CourseViewType,
  type CoursesView as CoursesViewType,
  type InsightsView as InsightsViewType,
  type LessonBriefView as LessonBriefViewType,
  type QuestionOption,
  type QuizBuilderView as QuizBuilderViewType,
  type ResultsView as ResultsViewType,
  type StudentHandout as StudentHandoutType,
  type StudentQuizView as StudentQuizViewType,
} from "@/lib/schemas";
import { buildQuizEvidence } from "./build-quiz-evidence";
import { isDataMock, loadViewFixture } from "./load-fixture";

export async function getCourses(): Promise<CoursesViewType> {
  if (isDataMock()) {
    return loadViewFixture("courses.json", CoursesView);
  }
  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { lessons: true } } },
  });
  return CoursesView.parse({
    courses: courses.map((c) => ({
      id: c.id,
      name: c.name,
      lessonCount: c._count.lessons,
    })),
  });
}

export async function getCourse(courseId: string): Promise<CourseViewType> {
  if (isDataMock()) {
    return loadViewFixture("course.json", CourseView);
  }
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      students: { orderBy: { studentCode: "asc" } },
      lessons: {
        orderBy: { order: "asc" },
        include: { assessments: true },
      },
    },
  });
  if (!course) throw new Error("Course not found");
  return CourseView.parse({
    id: course.id,
    name: course.name,
    lessons: course.lessons.map((lesson) => ({
      id: lesson.id,
      order: lesson.order,
      title: lesson.title,
      status: deriveLessonStatus(lesson.assessments),
    })),
    roster: course.students.map((s) => ({
      id: s.id,
      studentCode: s.studentCode,
      name: s.name,
      email: s.email,
    })),
  });
}

export async function getAnalysisView(
  lessonId: string,
): Promise<AnalysisViewType> {
  if (isDataMock()) {
    return loadViewFixture("analysis.json", AnalysisView);
  }
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      course: true,
      assessments: true,
      concepts: true,
      insights: { where: { phase: "bridge" } },
      sections: {
        orderBy: { order: "asc" },
        include: {
          findings: true,
          concepts: { include: { concept: true } },
        },
      },
    },
  });
  if (!lesson) throw new Error("Lesson not found");

  const pre = lesson.assessments.find((a) => a.kind === "pre");

  let reviewGuide: AnalysisViewType["reviewGuide"] = null;
  const cachedBridge = lesson.insights[0];
  if (cachedBridge) {
    const parsedBridge = ReviewGuide.safeParse(cachedBridge.payload);
    if (parsedBridge.success) {
      reviewGuide = parsedBridge.data;
    }
  }

  if (!reviewGuide) {
    const previousLesson = await prisma.lesson.findFirst({
      where: { courseId: lesson.courseId, order: { lt: lesson.order } },
      orderBy: { order: "desc" },
      include: {
        insights: { where: { phase: "post" } },
        assessments: {
          where: { kind: "post" },
          include: {
            questions: { include: { concept: true, responses: true } },
            lesson: { include: { course: { include: { students: true } } } },
          },
        },
      },
    });
    const prevPost = previousLesson?.assessments[0];
    if (previousLesson && prevPost) {
      const prevEvidence = buildQuizEvidence(prevPost);
      const answeredCount = computeParticipation(prevEvidence).answered;
      if (answeredCount > 0) {
        const weakStats = computeConceptStats(prevEvidence)
          .filter((s) => s.gap > 0)
          .sort((a, b) => b.gapRate - a.gapRate)
          .slice(0, 3)
          .map((s) => ({
            conceptName: s.conceptName,
            gapCount: s.gap,
            answered: s.answered,
          }));
        const postPayload = previousLesson.insights[0]?.payload as
          { notes?: { conceptName: string; change: string }[] } | undefined;
        const generated = await generateReviewGuide(
          previousLesson.title,
          {
            concepts: lesson.concepts.map((c) => ({
              name: c.name,
              kind: c.kind,
            })),
            sections: lesson.sections.map((s) => ({
              title: s.title,
              text: s.text.length > 0 ? s.text : s.title,
              teaches: s.concepts
                .filter((sc) => sc.concept.kind === "objective")
                .map((sc) => sc.concept.name),
              reliesOn: s.concepts
                .filter((sc) => sc.concept.kind === "prerequisite")
                .map((sc) => sc.concept.name),
              findings: s.findings.map((f) => ({
                type: f.type,
                severity: f.severity as 1 | 2 | 3,
                explanation: f.explanation,
                suggestion: f.suggestion,
              })),
            })),
          },
          weakStats,
          postPayload?.notes ?? [],
        );
        const parsedGuide = ReviewGuide.safeParse(generated);
        if (parsedGuide.success) {
          reviewGuide = parsedGuide.data;
          await prisma.insight.upsert({
            where: { lessonId_phase: { lessonId, phase: "bridge" } },
            create: {
              lessonId,
              phase: "bridge",
              payload: reviewGuide,
              responseCount: answeredCount,
            },
            update: {
              payload: reviewGuide,
              responseCount: answeredCount,
            },
          });
        }
      }
    }
  }

  return AnalysisView.parse({
    lesson: {
      id: lesson.id,
      courseId: lesson.courseId,
      courseName: lesson.course.name,
      order: lesson.order,
      title: lesson.title,
      status: deriveLessonStatus(lesson.assessments),
    },
    objectives: lesson.objectives,
    sections: lesson.sections.map((section) => {
      const openFindings = section.findings.filter(
        (f) => f.teacherStatus !== "dismissed",
      );
      const risk = openFindings.reduce(
        (max, f) => Math.max(max, f.severity),
        0,
      );
      return {
        id: section.id,
        order: section.order,
        title: section.title,
        text: section.text,
        risk,
        teaches: section.concepts
          .filter((sc) => sc.concept.kind === "objective")
          .map((sc) => sc.conceptId),
        reliesOn: section.concepts
          .filter((sc) => sc.concept.kind === "prerequisite")
          .map((sc) => sc.conceptId),
        findings: section.findings.map((f) => ({
          id: f.id,
          type: f.type,
          severity: f.severity,
          explanation: f.explanation,
          suggestion: f.suggestion,
          teacherStatus: f.teacherStatus,
          draft: f.draft ? f.draft : null,
        })),
      };
    }),
    concepts: lesson.concepts.map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind,
    })),
    preQuizId: pre?.id ?? null,
    reviewGuide,
  });
}

export async function getQuizBuilderView(
  lessonId: string,
  kind: AssessmentKindType,
): Promise<QuizBuilderViewType> {
  if (isDataMock()) {
    const file =
      kind === "pre" ? "quiz-builder-pre.json" : "quiz-builder-post.json";
    return loadViewFixture(file, QuizBuilderView);
  }
  AssessmentKind.parse(kind);
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      course: { include: { students: true } },
      assessments: {
        where: { kind },
        include: {
          questions: { include: { concept: true, responses: true } },
        },
      },
    },
  });
  if (!lesson) throw new Error("Lesson not found");
  const allAssessments = await prisma.assessment.findMany({
    where: { lessonId },
  });
  const assessment = lesson.assessments[0] ?? null;
  const submittedIds = new Set(
    assessment?.questions.flatMap((q) => q.responses.map((r) => r.studentId)) ??
      [],
  );
  const submitted = lesson.course.students
    .filter((s) => submittedIds.has(s.id))
    .map((s) => ({
      id: s.id,
      studentCode: s.studentCode,
      name: s.name,
    }));
  const notSubmitted = lesson.course.students
    .filter((s) => !submittedIds.has(s.id))
    .map((s) => ({
      id: s.id,
      studentCode: s.studentCode,
      name: s.name,
    }));

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  return QuizBuilderView.parse({
    lesson: {
      id: lesson.id,
      courseId: lesson.courseId,
      courseName: lesson.course.name,
      order: lesson.order,
      title: lesson.title,
      status: deriveLessonStatus(allAssessments),
    },
    kind,
    assessment: assessment
      ? {
          id: assessment.id,
          status: assessment.status,
          questions: assessment.questions.map((q) => ({
            id: q.id,
            conceptId: q.conceptId,
            conceptName: q.concept.name,
            prompt: q.prompt,
            options: q.options as QuestionOption[],
            correctIndex: q.correctIndex,
          })),
        }
      : null,
    quizUrl:
      assessment && assessment.status !== "draft"
        ? `${appUrl}/quiz/${assessment.id}`
        : null,
    submitted,
    notSubmitted,
  });
}

export async function getInsightsView(
  lessonId: string,
): Promise<InsightsViewType> {
  if (isDataMock()) {
    return loadViewFixture("insights.json", InsightsView);
  }
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      course: true,
      assessments: true,
      concepts: true,
      sections: {
        include: {
          findings: true,
          concepts: true,
        },
      },
      insights: { where: { phase: "pre" } },
    },
  });
  if (!lesson) throw new Error("Lesson not found");

  const pre = await prisma.assessment.findUnique({
    where: { lessonId_kind: { lessonId, kind: "pre" } },
    include: {
      questions: { include: { concept: true, responses: true } },
      lesson: { include: { course: { include: { students: true } } } },
    },
  });

  if (!pre) {
    return InsightsView.parse({
      lesson: {
        id: lesson.id,
        courseId: lesson.courseId,
        courseName: lesson.course.name,
        order: lesson.order,
        title: lesson.title,
        status: deriveLessonStatus(lesson.assessments),
      },
      participation: {
        rosterSize: 0,
        answered: 0,
        missing: [],
      },
      concepts: [],
      students: [],
      mastery: [],
      conceptStats: [],
      readinessGroups: [],
      gapGroups: [],
      checkIns: [],
      predicted: [],
      misconceptions: [],
      notYetLearned: [],
      recommendations: null,
    });
  }

  const evidence = buildQuizEvidence(pre);
  const sectionEvidence = lesson.sections.map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
    teaches: s.concepts
      .filter((sc) =>
        lesson.concepts.find(
          (c) => c.id === sc.conceptId && c.kind === "objective",
        ),
      )
      .map((sc) => sc.conceptId),
    reliesOn: s.concepts
      .filter((sc) =>
        lesson.concepts.find(
          (c) => c.id === sc.conceptId && c.kind === "prerequisite",
        ),
      )
      .map((sc) => sc.conceptId),
    findings: s.findings.map((f) => ({
      severity: f.severity as 1 | 2 | 3,
      teacherStatus: f.teacherStatus,
    })),
  }));

  const objectives = lesson.concepts.filter((c) => c.kind === "objective");
  const cached = lesson.insights[0];
  const payload = cached?.payload as
    | {
        recommendations?: InsightsViewType["recommendations"] extends infer R
          ? R extends { items: infer I }
            ? I
            : never
          : never;
      }
    | undefined;

  const studentWrongAnswers = pre.questions.flatMap((q) => {
    const options = q.options as QuestionOption[];
    return q.responses
      .filter((r) => !r.correct)
      .map((r) => {
        const chosen =
          r.selectedIndex === null ? null : (options[r.selectedIndex] ?? null);
        return {
          studentId: r.studentId,
          conceptName: q.concept.name,
          questionPrompt: q.prompt,
          selectedText: chosen?.text ?? null,
          misconception:
            r.selectedIndex === null
              ? "Not yet learned (I don't know)"
              : (chosen?.misconception ?? null),
        };
      });
  });

  return InsightsView.parse({
    lesson: {
      id: lesson.id,
      courseId: lesson.courseId,
      courseName: lesson.course.name,
      order: lesson.order,
      title: lesson.title,
      status: deriveLessonStatus(lesson.assessments),
    },
    participation: computeParticipation(evidence),
    concepts: evidence.concepts,
    students: evidence.roster.filter((s) =>
      evidence.answers.some((a) => a.studentId === s.id),
    ),
    mastery: computeMastery(evidence),
    conceptStats: computeConceptStats(evidence),
    readinessGroups: computeReadinessGroups(evidence),
    gapGroups: computeGapGroups(evidence),
    checkIns: computeCheckInsBefore(evidence),
    predicted: computePredictedDifficulty(
      sectionEvidence,
      objectives.map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
      evidence,
    ),
    misconceptions: computeMisconceptions(evidence),
    notYetLearned: computeNotYetLearned(evidence),
    studentWrongAnswers,
    recommendations:
      cached && payload?.recommendations
        ? {
            items: payload.recommendations,
            basedOnResponses: cached.responseCount,
          }
        : null,
  });
}

export async function getResultsView(
  lessonId: string,
): Promise<ResultsViewType> {
  if (isDataMock()) {
    return loadViewFixture("results.json", ResultsView);
  }
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      course: true,
      assessments: true,
      concepts: true,
      sections: {
        include: { findings: true, concepts: true },
      },
      insights: { where: { phase: "post" } },
    },
  });
  if (!lesson) throw new Error("Lesson not found");

  const include = {
    questions: { include: { concept: true, responses: true } },
    lesson: { include: { course: { include: { students: true } } } },
  } as const;

  const pre = await prisma.assessment.findUnique({
    where: { lessonId_kind: { lessonId, kind: "pre" } },
    include,
  });
  const post = await prisma.assessment.findUnique({
    where: { lessonId_kind: { lessonId, kind: "post" } },
    include,
  });

  if (!pre || !post) {
    return ResultsView.parse({
      lesson: {
        id: lesson.id,
        courseId: lesson.courseId,
        courseName: lesson.course.name,
        order: lesson.order,
        title: lesson.title,
        status: deriveLessonStatus(lesson.assessments),
      },
      participation: { rosterSize: 0, answered: 0, missing: [] },
      comparisons: [],
      prePostChanges: [],
      unclosedGaps: [],
      misconceptions: [],
      notYetLearned: [],
      notes: null,
    });
  }

  const preEvidence = buildQuizEvidence(pre);
  const postEvidence = buildQuizEvidence(post);
  const sectionEvidence = lesson.sections.map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
    teaches: s.concepts
      .filter((sc) =>
        lesson.concepts.some(
          (c) => c.id === sc.conceptId && c.kind === "objective",
        ),
      )
      .map((sc) => sc.conceptId),
    reliesOn: s.concepts
      .filter((sc) =>
        lesson.concepts.some(
          (c) => c.id === sc.conceptId && c.kind === "prerequisite",
        ),
      )
      .map((sc) => sc.conceptId),
    findings: s.findings.map((f) => ({
      severity: f.severity as 1 | 2 | 3,
      teacherStatus: f.teacherStatus,
    })),
  }));
  const objectives = lesson.concepts
    .filter((c) => c.kind === "objective")
    .map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind as "objective" | "prerequisite",
    }));
  const predicted = computePredictedDifficulty(
    sectionEvidence,
    objectives,
    preEvidence,
  );
  const actual = computeActualDifficulty({
    ...postEvidence,
    concepts: postEvidence.concepts.filter((c) => c.kind === "objective"),
  });
  const weak = selectWeakPrerequisites(preEvidence);
  const cached = lesson.insights[0];

  return ResultsView.parse({
    lesson: {
      id: lesson.id,
      courseId: lesson.courseId,
      courseName: lesson.course.name,
      order: lesson.order,
      title: lesson.title,
      status: deriveLessonStatus(lesson.assessments),
    },
    participation: computeParticipation(postEvidence),
    comparisons: computeDifficultyComparisons(predicted, actual),
    prePostChanges: computePrePostChange(preEvidence, postEvidence, weak),
    unclosedGaps: computeCheckInsAfter(preEvidence, postEvidence),
    misconceptions: computeMisconceptions(postEvidence),
    notYetLearned: computeNotYetLearned(postEvidence),
    notes:
      cached && Array.isArray((cached.payload as { notes?: unknown }).notes)
        ? {
            items: (
              cached.payload as {
                notes: NonNullable<ResultsViewType["notes"]>["items"];
              }
            ).notes,
            basedOnResponses: cached.responseCount,
          }
        : null,
  });
}

export async function getStudentQuiz(
  assessmentId: string,
): Promise<StudentQuizViewType> {
  if (isDataMock()) {
    return loadViewFixture("student-quiz.json", StudentQuizView);
  }
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      questions: { orderBy: { id: "asc" } },
      lesson: { include: { course: true } },
    },
  });
  if (!assessment) throw new Error("Assessment not found");
  return StudentQuizView.parse({
    assessmentId: assessment.id,
    kind: assessment.kind,
    status: assessment.status,
    courseName: assessment.lesson.course.name,
    lessonTitle: assessment.lesson.title,
    questions: assessment.questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: (q.options as QuestionOption[]).map((o) => o.text),
    })),
  });
}

/** Stretch: one-page printable brief for the teacher. */
export async function getLessonBrief(
  lessonId: string,
): Promise<LessonBriefViewType> {
  if (isDataMock()) {
    return loadViewFixture("lesson-brief.json", LessonBriefView);
  }
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      course: true,
      assessments: true,
      concepts: true,
      sections: {
        orderBy: { order: "asc" },
        include: { findings: true },
      },
    },
  });
  if (!lesson) throw new Error("Lesson not found");

  return LessonBriefView.parse({
    lesson: {
      id: lesson.id,
      courseId: lesson.courseId,
      courseName: lesson.course.name,
      order: lesson.order,
      title: lesson.title,
      status: deriveLessonStatus(lesson.assessments),
    },
    objectives: lesson.objectives,
    prerequisites: lesson.concepts
      .filter((c) => c.kind === "prerequisite")
      .map((c) => c.name),
    objectivesConcepts: lesson.concepts
      .filter((c) => c.kind === "objective")
      .map((c) => c.name),
    acceptedFindings: lesson.sections.flatMap((section) =>
      section.findings
        .filter((f) => f.teacherStatus === "accepted")
        .map((f) => ({
          sectionTitle: section.title,
          type: f.type,
          severity: f.severity,
          suggestion: f.suggestion,
          draft: f.draft,
        })),
    ),
    sectionOutline: lesson.sections.map((section) => {
      const open = section.findings.filter(
        (f) => f.teacherStatus !== "dismissed",
      );
      return {
        order: section.order,
        title: section.title,
        risk: open.reduce((max, f) => Math.max(max, f.severity), 0),
      };
    }),
  });
}

/** Stretch: student handout derived from the review guide. */
export async function getStudentHandout(
  lessonId: string,
): Promise<StudentHandoutType> {
  if (isDataMock()) {
    return loadViewFixture("student-handout.json", StudentHandout);
  }
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      course: { include: { lessons: { orderBy: { order: "asc" } } } },
      concepts: true,
      sections: { orderBy: { order: "asc" } },
      insights: { where: { phase: "bridge" } },
    },
  });
  if (!lesson) throw new Error("Lesson not found");

  const cachedBridge = lesson.insights[0]
    ? ReviewGuide.safeParse(lesson.insights[0].payload)
    : null;
  if (cachedBridge?.success) {
    return StudentHandout.parse(
      generateStudentHandout(cachedBridge.data, lesson.title),
    );
  }

  const previous = lesson.course.lessons
    .filter((l) => l.order < lesson.order)
    .at(-1);
  const guide = await generateReviewGuide(
    previous?.title ?? "Previous lesson",
    {
      concepts: lesson.concepts.map((c) => ({
        name: c.name,
        kind: c.kind as "prerequisite" | "objective",
      })),
      sections: lesson.sections.map((s) => ({
        title: s.title,
        text: s.text.length > 0 ? s.text : s.title,
        teaches: [] as string[],
        reliesOn: [] as string[],
        findings: [],
      })),
    },
  );
  return StudentHandout.parse(generateStudentHandout(guide, lesson.title));
}

// Re-export for routes that need class stats helpers without circular imports.
export { buildClassStats };
