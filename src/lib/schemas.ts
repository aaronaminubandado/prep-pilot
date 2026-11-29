/**
 * Shared contract between the frontend, backend and logic tracks.
 *
 * Every shape that crosses a line between tracks is defined here: what a
 * screen reads (views), what a screen sends and receives (route bodies), what
 * the analytics rules take and return, and what the LLM functions return.
 *
 * SHARED FILE. Tell the other two people before changing it, and change the
 * matching file in fixtures/ in the same commit. See docs/DESIGN.md.
 *
 * Convention: each schema and its inferred type share one name, so
 * `CourseView` is both the Zod schema and the TypeScript type.
 */
import { z } from "zod";

// ---------------------------------------------------------------------------
// 1. Enumerations
// ---------------------------------------------------------------------------

/** One-to-one with the instructional problems listed in the concept brief. */
export const FindingType = z.enum([
  "unexplained_concept",
  "missing_prerequisite",
  "concept_density",
  "needs_example",
  "abrupt_transition",
  "simplify",
]);
export type FindingType = z.infer<typeof FindingType>;

export const FindingStatus = z.enum(["open", "accepted", "dismissed"]);
export type FindingStatus = z.infer<typeof FindingStatus>;

/** 1 = minor, 3 = likely to block understanding. */
export const Severity = z.number().int().min(1).max(3);
export type Severity = z.infer<typeof Severity>;

export const ConceptKind = z.enum(["prerequisite", "objective"]);
export type ConceptKind = z.infer<typeof ConceptKind>;

export const MasteryBand = z.enum(["secure", "developing", "gap"]);
export type MasteryBand = z.infer<typeof MasteryBand>;

export const ReadinessGroup = z.enum([
  "needs_support",
  "on_track",
  "ready_to_extend",
]);
export type ReadinessGroup = z.infer<typeof ReadinessGroup>;

export const DifficultyBucket = z.enum(["low", "medium", "high"]);
export type DifficultyBucket = z.infer<typeof DifficultyBucket>;

/** Predicted vs actual: buckets match, actual higher, actual lower. */
export const Verdict = z.enum(["confirmed", "missed", "overestimated"]);
export type Verdict = z.infer<typeof Verdict>;

export const AssessmentKind = z.enum(["pre", "post"]);
export type AssessmentKind = z.infer<typeof AssessmentKind>;

export const AssessmentStatus = z.enum(["draft", "open", "closed"]);
export type AssessmentStatus = z.infer<typeof AssessmentStatus>;

/** Derived from the lesson's quizzes, never stored. */
export const LessonStatus = z.enum([
  "analysed",
  "pre_quiz_open",
  "ready_to_teach",
  "post_quiz_open",
  "complete",
]);
export type LessonStatus = z.infer<typeof LessonStatus>;

export const InsightPhase = z.enum(["pre", "post"]);
export type InsightPhase = z.infer<typeof InsightPhase>;

export const CheckInReason = z.enum([
  "multiple_gaps",
  "did_not_answer",
  "gap_not_closed",
]);
export type CheckInReason = z.infer<typeof CheckInReason>;

// ---------------------------------------------------------------------------
// 2. Building blocks
// ---------------------------------------------------------------------------

export const Id = z.string().min(1);
export type Id = z.infer<typeof Id>;

/** A share between 0 and 1. Always show it next to the counts it came from. */
export const Rate = z.number().min(0).max(1);

const Count = z.number().int().min(0);

/** A student as shown to the teacher. Never sent to an LLM. */
export const StudentRef = z.object({
  id: Id,
  /** The ID the student types to open a quiz. Unique within a course. */
  studentCode: z.string().min(1),
  name: z.string().min(1),
  email: z.email().optional(),
});
export type StudentRef = z.infer<typeof StudentRef>;

export const RosterStudent = StudentRef.extend({
  email: z.email(),
});
export type RosterStudent = z.infer<typeof RosterStudent>;

export const ConceptRef = z.object({
  id: Id,
  name: z.string().min(1),
  kind: ConceptKind,
});
export type ConceptRef = z.infer<typeof ConceptRef>;

/**
 * One answer choice. The correct option has `misconception` and
 * `explanation` set to null; every wrong option has both filled in.
 */
export const QuestionOption = z.object({
  text: z.string().min(1),
  /** Short label for the wrong idea behind this choice. */
  misconception: z.string().nullable(),
  /** One line shown to a student who picked this choice. */
  explanation: z.string().nullable(),
});
export type QuestionOption = z.infer<typeof QuestionOption>;

/** A question with its answer key. Teacher-side only. */
export const Question = z
  .object({
    id: Id,
    conceptId: Id,
    conceptName: z.string().min(1),
    prompt: z.string().min(1),
    options: z.array(QuestionOption).min(2),
    correctIndex: z.number().int().min(0),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: "correctIndex must point at one of the options",
    path: ["correctIndex"],
  });
export type Question = z.infer<typeof Question>;

// ---------------------------------------------------------------------------
// 3. LLM outputs
//
// Returned by the logic track's functions in src/lib/llm (and stored in
// fixtures/llm), then saved to the database by the backend's routes. The LLM
// never sees database ids, so these refer to concepts by name. The frontend
// never sees these shapes.
// ---------------------------------------------------------------------------

export const LlmAnalysis = z.object({
  concepts: z.array(
    z.object({
      name: z.string().min(1),
      kind: ConceptKind,
    }),
  ),
  sections: z.array(
    z.object({
      title: z.string().min(1),
      text: z.string().min(1),
      /** Names of objective concepts this section teaches. */
      teaches: z.array(z.string()),
      /** Names of prerequisite concepts this section relies on. */
      reliesOn: z.array(z.string()),
      findings: z.array(
        z.object({
          type: FindingType,
          severity: Severity,
          /** Why a student may find this hard. */
          explanation: z.string().min(1),
          /** What the teacher could change. */
          suggestion: z.string().min(1),
        }),
      ),
    }),
  ),
});
export type LlmAnalysis = z.infer<typeof LlmAnalysis>;

export const LlmDraftFix = z.object({
  /** The example, recap paragraph or rewrite, ready to copy. */
  draft: z.string().min(1),
});
export type LlmDraftFix = z.infer<typeof LlmDraftFix>;

export const LlmAssessment = z.object({
  questions: z.array(
    z
      .object({
        conceptName: z.string().min(1),
        prompt: z.string().min(1),
        options: z.array(QuestionOption).min(2),
        correctIndex: z.number().int().min(0),
      })
      .refine((q) => q.correctIndex < q.options.length, {
        message: "correctIndex must point at one of the options",
        path: ["correctIndex"],
      }),
  ),
});
export type LlmAssessment = z.infer<typeof LlmAssessment>;

/** One suggestion for restructuring the material for this class. */
export const Recommendation = z.object({
  targetKind: z.enum(["section", "group", "concept"]),
  /** Section title, group name or concept name. Must exist in the lesson. */
  target: z.string().min(1),
  action: z.string().min(1),
  /** The numbers this rests on, e.g. "9 of 22 have a gap in loops". */
  evidence: z.string().min(1),
});
export type Recommendation = z.infer<typeof Recommendation>;

export const LlmPreInsights = z.object({
  /** Ranked, most important first. */
  recommendations: z.array(Recommendation).min(3).max(5),
});
export type LlmPreInsights = z.infer<typeof LlmPreInsights>;

/** The rules decide the verdict; the LLM only explains it. */
export const NextLessonNote = z.object({
  conceptName: z.string().min(1),
  likelyCause: z.string().min(1),
  /** What to change next time or carry into the next lesson. */
  change: z.string().min(1),
});
export type NextLessonNote = z.infer<typeof NextLessonNote>;

export const LlmPostInsights = z.object({
  notes: z.array(NextLessonNote).min(1),
});
export type LlmPostInsights = z.infer<typeof LlmPostInsights>;

// ---------------------------------------------------------------------------
// 4. Analytics: inputs
//
// src/lib/analytics.ts (logic track) is pure: it takes these plain shapes
// and returns the outputs in section 5. The backend's query functions build
// the inputs from the database and call it.
// ---------------------------------------------------------------------------

/** One student's answer to one question. */
export const AnswerRecord = z.object({
  studentId: Id,
  questionId: Id,
  /** null means the student chose "I don't know". Counts as incorrect. */
  selectedIndex: z.number().int().min(0).nullable(),
  correct: z.boolean(),
});
export type AnswerRecord = z.infer<typeof AnswerRecord>;

/** Everything known about one quiz: who could answer, what was asked, what came back. */
export const QuizEvidence = z.object({
  kind: AssessmentKind,
  roster: z.array(StudentRef),
  /** The concepts this quiz covers. */
  concepts: z.array(ConceptRef),
  questions: z.array(Question),
  answers: z.array(AnswerRecord),
});
export type QuizEvidence = z.infer<typeof QuizEvidence>;

/** What the material analysis says about one section. */
export const SectionEvidence = z.object({
  id: Id,
  order: Count,
  title: z.string().min(1),
  /** Ids of objective concepts taught here. */
  teaches: z.array(Id),
  /** Ids of prerequisite concepts relied on here. */
  reliesOn: z.array(Id),
  /** Dismissed findings are ignored when scoring material risk. */
  findings: z.array(
    z.object({
      severity: Severity,
      teacherStatus: FindingStatus,
    }),
  ),
});
export type SectionEvidence = z.infer<typeof SectionEvidence>;

// ---------------------------------------------------------------------------
// 5. Analytics: outputs
// ---------------------------------------------------------------------------

/** One heatmap cell: "1 of 2 correct, developing". */
export const MasteryCell = z.object({
  studentId: Id,
  conceptId: Id,
  correct: Count,
  total: Count,
  band: MasteryBand,
});
export type MasteryCell = z.infer<typeof MasteryCell>;

/** "18 of 24 answered", and who has not. */
export const Participation = z.object({
  rosterSize: Count,
  answered: Count,
  missing: z.array(StudentRef),
});
export type Participation = z.infer<typeof Participation>;

export const ReadinessGroupMembers = z.object({
  group: ReadinessGroup,
  students: z.array(StudentRef),
});
export type ReadinessGroupMembers = z.infer<typeof ReadinessGroupMembers>;

/** Every student with a gap in one prerequisite. A student can be in several. */
export const GapGroup = z.object({
  conceptId: Id,
  conceptName: z.string(),
  students: z.array(StudentRef),
});
export type GapGroup = z.infer<typeof GapGroup>;

export const CheckIn = z.object({
  student: StudentRef,
  reason: CheckInReason,
  /** Names of the concepts involved. Empty for did_not_answer. */
  conceptNames: z.array(z.string()),
});
export type CheckIn = z.infer<typeof CheckIn>;

/** How the class did on one concept. Counts are students who answered. */
export const ConceptStat = z.object({
  conceptId: Id,
  conceptName: z.string(),
  kind: ConceptKind,
  answered: Count,
  secure: Count,
  developing: Count,
  gap: Count,
  /** gap / answered. */
  gapRate: Rate,
});
export type ConceptStat = z.infer<typeof ConceptStat>;

/** A wrong option that students chose, most-chosen first. */
export const Misconception = z.object({
  label: z.string(),
  conceptId: Id,
  conceptName: z.string(),
  questionId: Id,
  questionPrompt: z.string(),
  /** Students who chose this option. */
  count: Count,
  /** Students who answered this question. */
  answered: Count,
});
export type Misconception = z.infer<typeof Misconception>;

/** "I don't know" answers on one concept. Reported apart from misconceptions. */
export const NotYetLearned = z.object({
  conceptId: Id,
  conceptName: z.string(),
  /** "I don't know" answers across this concept's questions. */
  count: Count,
  /** All answers across this concept's questions. */
  answered: Count,
});
export type NotYetLearned = z.infer<typeof NotYetLearned>;

/**
 * The class picture handed to the LLM for recommendations.
 * Contains no student names or ids.
 */
export const ClassStats = z.object({
  rosterSize: Count,
  answered: Count,
  concepts: z.array(ConceptStat),
  readiness: z.array(
    z.object({
      group: ReadinessGroup,
      count: Count,
    }),
  ),
  misconceptions: z.array(Misconception),
  notYetLearned: z.array(NotYetLearned),
});
export type ClassStats = z.infer<typeof ClassStats>;

/** Per objective: 0.5 * materialRisk + 0.5 * classGapRate. */
export const PredictedDifficulty = z.object({
  /** The objective concept. */
  conceptId: Id,
  conceptName: z.string(),
  /** The sections that teach this objective. */
  sections: z.array(
    z.object({
      id: Id,
      title: z.string(),
    }),
  ),
  materialRisk: Rate,
  classGapRate: Rate,
  score: Rate,
  bucket: DifficultyBucket,
});
export type PredictedDifficulty = z.infer<typeof PredictedDifficulty>;

/** Per objective: share of wrong answers on its post-quiz questions. */
export const ActualDifficulty = z.object({
  conceptId: Id,
  conceptName: z.string(),
  wrong: Count,
  total: Count,
  wrongRate: Rate,
  bucket: DifficultyBucket,
});
export type ActualDifficulty = z.infer<typeof ActualDifficulty>;

export const DifficultyComparison = z.object({
  predicted: PredictedDifficulty,
  actual: ActualDifficulty,
  verdict: Verdict,
});
export type DifficultyComparison = z.infer<typeof DifficultyComparison>;

const BandCounts = z.object({
  answered: Count,
  secure: Count,
  developing: Count,
  gap: Count,
});

/** Class mastery on one retested prerequisite, before and after the lesson. */
export const PrePostChange = z.object({
  conceptId: Id,
  conceptName: z.string(),
  pre: BandCounts,
  post: BandCounts,
});
export type PrePostChange = z.infer<typeof PrePostChange>;

// ---------------------------------------------------------------------------
// 6. Views: what each screen reads
//
// One query function in src/lib/queries returns each view. With DATA_MOCK=1
// it returns the matching file in fixtures/views.
// ---------------------------------------------------------------------------

/** Shown in the lesson workspace header and stepper (screens 4 to 7). */
export const LessonHeader = z.object({
  id: Id,
  courseId: Id,
  courseName: z.string(),
  order: Count,
  title: z.string(),
  status: LessonStatus,
});
export type LessonHeader = z.infer<typeof LessonHeader>;

/** Screen 1. getCourses() */
export const CoursesView = z.object({
  courses: z.array(
    z.object({
      id: Id,
      name: z.string(),
      lessonCount: Count,
    }),
  ),
});
export type CoursesView = z.infer<typeof CoursesView>;

/** Screen 2. getCourse(courseId) */
export const CourseView = z.object({
  id: Id,
  name: z.string(),
  /** In curriculum order. */
  lessons: z.array(
    z.object({
      id: Id,
      order: Count,
      title: z.string(),
      status: LessonStatus,
    }),
  ),
  roster: z.array(RosterStudent),
});
export type CourseView = z.infer<typeof CourseView>;

export const FindingView = z.object({
  id: Id,
  type: FindingType,
  severity: Severity,
  explanation: z.string(),
  suggestion: z.string(),
  teacherStatus: FindingStatus,
  /** The drafted fix. null until the teacher asks for one. */
  draft: z.string().nullable(),
});
export type FindingView = z.infer<typeof FindingView>;

export const SectionView = z.object({
  id: Id,
  order: Count,
  title: z.string(),
  text: z.string(),
  /** Highest severity among findings not dismissed. 0 = none. Drives the badge. */
  risk: z.number().int().min(0).max(3),
  /** Ids of objective concepts taught here. */
  teaches: z.array(Id),
  /** Ids of prerequisite concepts relied on here. */
  reliesOn: z.array(Id),
  findings: z.array(FindingView),
});
export type SectionView = z.infer<typeof SectionView>;

/** Stretch. What to recap from the previous lesson before this one. */
export const ReviewGuide = z.object({
  previousLessonTitle: z.string(),
  items: z.array(
    z.object({
      conceptName: z.string(),
      /** Why it still matters, with the evidence from the previous lesson. */
      reason: z.string(),
      suggestion: z.string(),
    }),
  ),
});
export type ReviewGuide = z.infer<typeof ReviewGuide>;

/** Stretch. One-page printable lesson brief for the teacher. */
export const LessonBriefView = z.object({
  lesson: LessonHeader,
  objectives: z.array(z.string()),
  prerequisites: z.array(z.string()),
  objectivesConcepts: z.array(z.string()),
  acceptedFindings: z.array(
    z.object({
      sectionTitle: z.string(),
      type: FindingType,
      severity: Severity,
      suggestion: z.string(),
      draft: z.string().nullable(),
    }),
  ),
  sectionOutline: z.array(
    z.object({
      order: Count,
      title: z.string(),
      /** Highest open finding severity; 0 = none. */
      risk: z.number().int().min(0).max(3),
    }),
  ),
});
export type LessonBriefView = z.infer<typeof LessonBriefView>;

/** Stretch. Student-facing version of the review guide. */
export const StudentHandout = z.object({
  previousLessonTitle: z.string(),
  newLessonTitle: z.string(),
  items: z.array(
    z.object({
      conceptName: z.string(),
      /** Plain language for students, no gap counts. */
      remember: z.string(),
      tryThis: z.string(),
    }),
  ),
});
export type StudentHandout = z.infer<typeof StudentHandout>;

/** Screen 4. getAnalysisView(lessonId) */
export const AnalysisView = z.object({
  lesson: LessonHeader,
  objectives: z.array(z.string()),
  sections: z.array(SectionView),
  concepts: z.array(ConceptRef),
  /** null until the pre-quiz has been generated. */
  preQuizId: Id.nullable(),
  /** null unless an earlier lesson in the course has post-quiz results. */
  reviewGuide: ReviewGuide.nullable(),
});
export type AnalysisView = z.infer<typeof AnalysisView>;

/** Screen 5. getQuizBuilderView(lessonId, kind) */
export const QuizBuilderView = z.object({
  lesson: LessonHeader,
  kind: AssessmentKind,
  /** null until the quiz has been generated. */
  assessment: z
    .object({
      id: Id,
      status: AssessmentStatus,
      questions: z.array(Question),
    })
    .nullable(),
  /** The link students open. null until the quiz is published. */
  quizUrl: z.string().nullable(),
  submitted: z.array(StudentRef),
  notSubmitted: z.array(StudentRef),
});
export type QuizBuilderView = z.infer<typeof QuizBuilderView>;

/** Cached LLM output plus the number of responses it was based on. */
export const CachedRecommendations = z.object({
  items: z.array(Recommendation),
  /** Show Refresh when participation.answered is higher than this. */
  basedOnResponses: Count,
});
export type CachedRecommendations = z.infer<typeof CachedRecommendations>;

export const CachedNextLessonNotes = z.object({
  items: z.array(NextLessonNote),
  basedOnResponses: Count,
});
export type CachedNextLessonNotes = z.infer<typeof CachedNextLessonNotes>;

export const StudentWrongAnswer = z.object({
  studentId: Id,
  conceptName: z.string(),
  questionPrompt: z.string(),
  selectedText: z.string().nullable(),
  misconception: z.string().nullable(),
});
export type StudentWrongAnswer = z.infer<typeof StudentWrongAnswer>;

/**
 * Screen 6. getInsightsView(lessonId)
 * Before anyone has answered, participation.answered is 0 and the lists are empty.
 */
export const InsightsView = z.object({
  lesson: LessonHeader,
  participation: Participation,
  /** The prerequisites the pre-quiz covered: the heatmap columns. */
  concepts: z.array(ConceptRef),
  /** Students who answered: the heatmap rows. */
  students: z.array(StudentRef),
  mastery: z.array(MasteryCell),
  conceptStats: z.array(ConceptStat),
  readinessGroups: z.array(ReadinessGroupMembers),
  gapGroups: z.array(GapGroup),
  checkIns: z.array(CheckIn),
  /** Highest score first. */
  predicted: z.array(PredictedDifficulty),
  misconceptions: z.array(Misconception),
  notYetLearned: z.array(NotYetLearned),
  /** Per-student missed questions and misconceptions for the profile drawer. */
  studentWrongAnswers: z.array(StudentWrongAnswer).optional(),
  /** null until the teacher clicks "Generate recommendations". */
  recommendations: CachedRecommendations.nullable(),
});
export type InsightsView = z.infer<typeof InsightsView>;

/** Screen 7. getResultsView(lessonId) */
export const ResultsView = z.object({
  lesson: LessonHeader,
  participation: Participation,
  comparisons: z.array(DifficultyComparison),
  prePostChanges: z.array(PrePostChange),
  /** Students whose pre-quiz gap on a retested prerequisite is still a gap. */
  unclosedGaps: z.array(CheckIn),
  misconceptions: z.array(Misconception),
  notYetLearned: z.array(NotYetLearned),
  /** null until the teacher clicks "Generate next-lesson notes". */
  notes: CachedNextLessonNotes.nullable(),
});
export type ResultsView = z.infer<typeof ResultsView>;

/**
 * Screens 8 and 9. getStudentQuiz(assessmentId)
 * No answer key, misconception labels or explanations.
 */
export const StudentQuizView = z.object({
  assessmentId: Id,
  kind: AssessmentKind,
  status: AssessmentStatus,
  courseName: z.string(),
  lessonTitle: z.string(),
  questions: z.array(
    z.object({
      id: Id,
      prompt: z.string(),
      /** Option texts in order. The app adds "I don't know" itself. */
      options: z.array(z.string()),
    }),
  ),
});
export type StudentQuizView = z.infer<typeof StudentQuizView>;

// ---------------------------------------------------------------------------
// 7. API routes: request and response bodies
//
// All JSON unless noted. Every failure returns ApiError with a 4xx or 5xx
// status.
// ---------------------------------------------------------------------------

export const ApiError = z.object({
  error: z.string(),
});
export type ApiError = z.infer<typeof ApiError>;

/** POST /api/courses */
export const CreateCourseRequest = z.object({
  name: z.string().trim().min(1),
});
export type CreateCourseRequest = z.infer<typeof CreateCourseRequest>;

export const CreateCourseResponse = z.object({
  id: Id,
  name: z.string(),
});
export type CreateCourseResponse = z.infer<typeof CreateCourseResponse>;

/** POST /api/courses/[id]/students */
export const AddStudentsRequest = z.object({
  /** The pasted roster: one student per line, "ID, name, email". */
  text: z.string().min(1),
});
export type AddStudentsRequest = z.infer<typeof AddStudentsRequest>;

export const AddStudentsResponse = z.object({
  added: z.array(RosterStudent),
  /** Lines that could not be used, with the reason. */
  skipped: z.array(
    z.object({
      line: z.string(),
      reason: z.string(),
    }),
  ),
});
export type AddStudentsResponse = z.infer<typeof AddStudentsResponse>;

/**
 * POST /api/courses/[id]/lessons
 * Sent as multipart/form-data, not JSON. Form keys: `title`, `objectives`
 * (one per line), and either `file` (a PDF) or `text`. This schema describes
 * the fields after the server has parsed the form.
 */
export const CreateLessonFields = z.object({
  title: z.string().trim().min(1),
  objectives: z.array(z.string().trim().min(1)).min(1),
  /** Pasted lesson text. Omitted when a PDF is uploaded under `file`. */
  text: z.string().min(1).optional(),
});
export type CreateLessonFields = z.infer<typeof CreateLessonFields>;

export const CreateLessonResponse = z.object({
  lessonId: Id,
});
export type CreateLessonResponse = z.infer<typeof CreateLessonResponse>;

/** PATCH /api/findings/[id] */
export const UpdateFindingRequest = z
  .object({
    teacherStatus: z.enum(["accepted", "dismissed"]).optional(),
    /** The teacher's wording of why the section is hard. */
    explanation: z.string().trim().min(1).max(1000).optional(),
    /** The teacher's wording of the suggested change. */
    suggestion: z.string().trim().min(1).max(1000).optional(),
  })
  .refine(
    (v) =>
      v.teacherStatus !== undefined ||
      v.explanation !== undefined ||
      v.suggestion !== undefined,
    { message: "Provide teacherStatus, explanation or suggestion" },
  );
export type UpdateFindingRequest = z.infer<typeof UpdateFindingRequest>;

export const UpdateFindingResponse = z.object({
  id: Id,
  teacherStatus: FindingStatus,
});
export type UpdateFindingResponse = z.infer<typeof UpdateFindingResponse>;

/** POST /api/findings/[id]/draft has no request body. */
export const DraftFindingResponse = z.object({
  id: Id,
  draft: z.string(),
});
export type DraftFindingResponse = z.infer<typeof DraftFindingResponse>;

/** POST /api/lessons/[id]/assessments */
export const GenerateAssessmentRequest = z.object({
  kind: AssessmentKind,
  /**
   * Pre-quiz only: the prerequisite concepts the teacher kept after
   * reviewing the analysis. Omit to use all of them.
   */
  conceptIds: z.array(Id).min(1).optional(),
});
export type GenerateAssessmentRequest = z.infer<
  typeof GenerateAssessmentRequest
>;

export const GenerateAssessmentResponse = z.object({
  assessmentId: Id,
});
export type GenerateAssessmentResponse = z.infer<
  typeof GenerateAssessmentResponse
>;

/** PATCH /api/assessments/[id] */
export const QuestionEdit = z
  .object({
    id: Id,
    prompt: z.string().min(1),
    options: z.array(QuestionOption).min(2),
    correctIndex: z.number().int().min(0),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: "correctIndex must point at one of the options",
    path: ["correctIndex"],
  });
export type QuestionEdit = z.infer<typeof QuestionEdit>;

export const UpdateAssessmentRequest = z.object({
  /**
   * The full list of questions to keep. A question left out is deleted.
   * Only allowed while the quiz is a draft.
   */
  questions: z.array(QuestionEdit).min(1).optional(),
  /** "open" publishes the quiz, "closed" stops new submissions. */
  status: z.enum(["open", "closed"]).optional(),
});
export type UpdateAssessmentRequest = z.infer<typeof UpdateAssessmentRequest>;

export const UpdateAssessmentResponse = z.object({
  id: Id,
  status: AssessmentStatus,
});
export type UpdateAssessmentResponse = z.infer<typeof UpdateAssessmentResponse>;

// ---------------------------------------------------------------------------
// Teacher edits to names and text. Each PATCH sends only the fields that
// changed and returns the id. Student IDs (studentCode) are not editable, so
// quiz links and existing responses keep working.
// ---------------------------------------------------------------------------

const EditText = (max: number) => z.string().trim().min(1).max(max);

export const UpdateCourseRequest = z.object({
  name: EditText(120),
});
export type UpdateCourseRequest = z.infer<typeof UpdateCourseRequest>;

export const UpdateLessonRequest = z
  .object({
    title: EditText(160).optional(),
    objectives: z.array(EditText(300)).min(1).max(20).optional(),
  })
  .refine((v) => v.title !== undefined || v.objectives !== undefined, {
    message: "Provide title and/or objectives",
  });
export type UpdateLessonRequest = z.infer<typeof UpdateLessonRequest>;

export const UpdateStudentRequest = z
  .object({
    name: EditText(120).optional(),
    email: z.email().optional(),
  })
  .refine((v) => v.name !== undefined || v.email !== undefined, {
    message: "Provide name and/or email",
  });
export type UpdateStudentRequest = z.infer<typeof UpdateStudentRequest>;

export const UpdateSectionRequest = z
  .object({
    title: EditText(160).optional(),
    text: EditText(50000).optional(),
  })
  .refine((v) => v.title !== undefined || v.text !== undefined, {
    message: "Provide title and/or text",
  });
export type UpdateSectionRequest = z.infer<typeof UpdateSectionRequest>;

export const UpdateConceptRequest = z.object({
  name: EditText(120),
});
export type UpdateConceptRequest = z.infer<typeof UpdateConceptRequest>;

/** Every edit route answers with the id of the row it changed. */
export const UpdatedIdResponse = z.object({ id: Id });
export type UpdatedIdResponse = z.infer<typeof UpdatedIdResponse>;

/** POST /api/assessments/[id]/send has no request body. */
export const SendAssessmentResponse = z.object({
  sent: Count,
  /** "logged" means no SMTP settings: the email went to the server console. */
  mode: z.enum(["smtp", "logged"]),
});
export type SendAssessmentResponse = z.infer<typeof SendAssessmentResponse>;

/** POST /api/assessments/[id]/identify. 404 when the ID is not on the roster. */
export const IdentifyStudentRequest = z.object({
  studentCode: z.string().trim().min(1),
});
export type IdentifyStudentRequest = z.infer<typeof IdentifyStudentRequest>;

export const IdentifyStudentResponse = z.object({
  studentId: Id,
  name: z.string(),
  /** One attempt per student: true means show the thank-you state. */
  alreadySubmitted: z.boolean(),
});
export type IdentifyStudentResponse = z.infer<typeof IdentifyStudentResponse>;

/** POST /api/assessments/[id]/responses */
export const SubmitResponsesRequest = z.object({
  studentId: Id,
  answers: z.array(
    z.object({
      questionId: Id,
      /** null means "I don't know". */
      selectedIndex: z.number().int().min(0).nullable(),
    }),
  ),
});
export type SubmitResponsesRequest = z.infer<typeof SubmitResponsesRequest>;

/** The feedback a student sees straight after submitting. */
export const SubmitResponsesResponse = z.object({
  concepts: z.array(
    z.object({
      conceptName: z.string(),
      correct: Count,
      total: Count,
    }),
  ),
  /** One entry per question not answered correctly. */
  wrongAnswers: z.array(
    z.object({
      questionId: Id,
      prompt: z.string(),
      /** The text the student chose. null for "I don't know". */
      selected: z.string().nullable(),
      /** Why that choice was wrong. null for "I don't know". */
      explanation: z.string().nullable(),
    }),
  ),
});
export type SubmitResponsesResponse = z.infer<typeof SubmitResponsesResponse>;

/** POST /api/lessons/[id]/insights. Generates and caches the LLM output. */
export const GenerateInsightsRequest = z.object({
  phase: InsightPhase,
});
export type GenerateInsightsRequest = z.infer<typeof GenerateInsightsRequest>;

export const GenerateInsightsResponse = z.discriminatedUnion("phase", [
  z.object({
    phase: z.literal("pre"),
    recommendations: CachedRecommendations,
  }),
  z.object({
    phase: z.literal("post"),
    notes: CachedNextLessonNotes,
  }),
]);
export type GenerateInsightsResponse = z.infer<typeof GenerateInsightsResponse>;
