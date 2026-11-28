import type {
  AssessmentKind,
  AssessmentStatus,
  LessonStatus,
} from "@/lib/schemas";

type AssessmentRef = {
  kind: AssessmentKind;
  status: AssessmentStatus;
};

/** Derived from the lesson's quizzes, never stored. */
export function deriveLessonStatus(assessments: AssessmentRef[]): LessonStatus {
  const pre = assessments.find((a) => a.kind === "pre");
  const post = assessments.find((a) => a.kind === "post");

  if (post?.status === "closed") return "complete";
  if (post?.status === "open") return "post_quiz_open";
  if (pre?.status === "closed" || pre?.status === "open") {
    if (pre.status === "open") return "pre_quiz_open";
    return "ready_to_teach";
  }
  return "analysed";
}
