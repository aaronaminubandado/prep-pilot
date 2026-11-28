# Prep Pilot MVP: UI and Implementation Design

Prep Pilot helps a teacher review a lesson's material, find out what the class already knows, and compare what was predicted to be hard with what students actually struggled on.

This document is the contract for a 24-hour, two-person build. The work is split into a **frontend track** and a **backend track**, one person each, that meet at the shapes in [src/lib/schemas.ts](../src/lib/schemas.ts). Task lists are in [tasks-frontend.md](tasks-frontend.md) and [tasks-backend.md](tasks-backend.md).

## Scope

- **In:** one teacher (no login), courses containing ordered lessons, a student roster per course entered by the teacher, PDF or pasted-text upload, multiple-choice quizzes only, rule-based student profiles, feedback to students on their answers, drafted fixes for accepted findings, one lesson run live end to end in the demo.
- **Stretch, in this order:** teacher-facing review guide that bridges the previous lesson into a new one; exercises per student group; printable one-page lesson brief; student-facing version of the review guide.
- **Out:** accounts and auth, student dashboard, slide (pptx) parsing, free-text answers, lesson versioning, LMS integration, clustering or any other trained model.
- **Wording rule for the UI:** findings are "instructional risk indicators", never a measurement of cognitive load.
- **Evidence rule for the UI:** show counts ("1 of 2 correct", "18 of 24 answered") next to any band or percentage, because two questions per concept is thin evidence.
- **Privacy rule:** LLM calls receive class-level numbers and quiz content, never student names.
- **Known shortcut:** a student's ID is the only check on the quiz link. Acceptable for a demo, not for real use.

## Screens: 9 total

Screens 4 to 7 share one lesson workspace with a four-step stepper: Analysis, Pre-quiz, Insights, Results.

**Teacher (7)**

1. **Course dashboard** `/` - "+" add course button and the list of existing courses. Adding a course is a dialog asking only for the name.
2. **Course page** `/courses/[courseId]` - lessons in curriculum order with a status each, "+ lesson" button, and a roster panel where the teacher pastes students (ID, name, email, one per line).
3. **New lesson** `/courses/[courseId]/lessons/new` - lesson name, PDF upload or pasted text, learning objectives (one per line). Submitting runs extraction and analysis, with a progress state.
4. **Material analysis** `/lessons/[id]/analysis` - left: sections in order with a risk badge each; right: the selected section's findings (type, why it is hard, suggested fix) with Accept / Dismiss. An accepted finding gets a "Draft this" button that writes the example, recap, or rewrite for the teacher to copy. Side panel: detected prerequisite concepts, each with a tick box; the teacher unticks any they do not want tested. The teacher reviews this first, then clicks "Generate pre-quiz".
5. **Quiz builder** `/lessons/[id]/quiz/[kind]` - one screen reused for `pre` and `post`. Questions grouped by concept, inline edit, delete, Publish. Each wrong option shows its misconception label and the one-line explanation students will see. After publishing: "Email link to class", "Copy link", and a live list of who has and has not submitted.
6. **Classroom insights** `/lessons/[id]/insights` - the main demo screen.
   - Participation: how many of the roster answered, and who has not.
   - Student-by-concept mastery heatmap, each cell showing its count.
   - Readiness groups (Needs support, On track, Ready to extend) and gap groups (one per prerequisite, listing the students missing it).
   - Check-in list: the students the teacher should speak to first.
   - Objectives ranked by predicted difficulty for this class, each with the sections that teach it.
   - Top misconceptions from the pre-quiz.
   - "Generate recommendations" button, then suggestions for restructuring the material, each with its evidence.
   - Clicking a student opens a profile drawer.
7. **Post-lesson results** `/lessons/[id]/results` - participation, predicted vs actual difficulty per objective, change on the retested prerequisites between pre-quiz and post-quiz, students whose gaps did not close, top misconceptions, and next-lesson notes: what to carry into the following lesson.

**Student (2), both on the emailed link** `/quiz/[assessmentId]`

8. **ID check** - student enters their student ID; the app finds them in the course roster.
9. **Quiz** - shows the student's name, one question per page, progress bar. Every question has an "I don't know" choice, added by the app. One attempt per student. After submitting, the student sees their result per concept and, for each wrong answer, why it was wrong.

```mermaid
flowchart LR
  Courses[CourseDashboard] --> Course[CoursePage]
  Course --> Upload[NewLesson]
  Upload --> Analysis[MaterialAnalysis]
  Analysis --> PreBuilder[PreQuizBuilder]
  PreBuilder -->|"email link"| StudentPre[StudentsTakePreQuiz]
  StudentPre --> Insights[ClassroomInsights]
  Insights --> PostBuilder[PostQuizBuilder]
  PostBuilder -->|"email link"| StudentPost[StudentsTakePostQuiz]
  StudentPost --> Results[ResultsAndNextLessonNotes]
  Results -.->|"stretch: review guide"| Upload
```

## Stack

Everything below is already installed. Adding a package or a UI component later changes shared files, so tell the other person first.

- **App:** Next.js 16.4 (App Router, TypeScript, `src/` folder), React 19, npm.
- **UI:** Tailwind 4, shadcn/ui (base-nova style, built on Base UI), `lucide-react` icons, Recharts for charts. Components installed in [src/components/ui/](../src/components/ui/): button, dialog, card, badge, input, textarea, label, tabs, table, sheet (the side drawer), progress, sonner (toasts), skeleton.
- **Database:** PostgreSQL through Prisma 7.10, reached only through `DATABASE_URL`. Installed: `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, plus `dotenv` and `tsx` for the config and seed scripts. Each person runs the database locally from `docker-compose.yml`.
- **LLM:** Vercel AI SDK 7 (`ai`): `generateText` with `Output.object({ schema })` and Zod schemas. (`generateObject` is deprecated.) Provider packages installed: `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai`. See Models.
- **Validation:** Zod 4.
- **PDF text:** `unpdf`.
- **Email:** Nodemailer over SMTP, so no sending domain has to be verified. Without SMTP settings the app logs the email and the teacher uses "Copy link".
- **Tooling:** Vitest, ESLint, Prettier with the Tailwind plugin.

### Next.js rules that differ from older versions

This Next.js version turns on Cache Components by default. Two rules follow, both checked during the scaffold:

- **A page that reads data or route `params` must have a Suspense boundary above it,** or `next build` fails. [src/app/loading.tsx](../src/app/loading.tsx) provides one for every page. Do not delete it; a route folder may add its own for a closer-fitting placeholder.
- **Never add `"use cache"`.** Quiz numbers must be live on every request.

[AGENTS.md](../AGENTS.md) tells coding agents to read the Next.js docs bundled in `node_modules/next/dist/docs/` before writing code, because other APIs have changed too.

## How the two tracks meet

```mermaid
flowchart LR
  subgraph fe [Frontend track]
    Screens[ScreensAndComponents]
    Analytics[AnalyticsRules]
  end
  subgraph contract [Shared contract]
    Schemas[SchemasFile]
    ViewFixtures[ViewFixtures]
  end
  subgraph be [Backend track]
    Queries[QueryFunctions]
    Routes[ApiRoutes]
    Llm[LlmFunctions]
    Db[PrismaAndPostgres]
  end
  Screens -->|"read: one call per screen"| Queries
  Screens -->|"write: fetch"| Routes
  Queries --> Analytics
  Queries --> Db
  Routes --> Db
  Routes --> Llm
  Schemas -.-> Screens
  Schemas -.-> Queries
  Schemas -.-> Routes
```

- **Reads:** each screen makes one call to a query function in `src/lib/queries/`. Pages never import Prisma.
- **Writes:** screens call the API routes with `fetch`.
- **Every shape that crosses the line** is a Zod schema in [src/lib/schemas.ts](../src/lib/schemas.ts).
- **Mock first:** with `DATA_MOCK=1`, every query function returns its file from `fixtures/views/` and every route returns a canned response. The backend replaces these with real ones behind the same signatures, so the frontend never waits.

## File ownership

Each person, and each person's Cursor agent, edits only their own folders. The always-applied rule in [.cursor/rules/prep-pilot.mdc](../.cursor/rules/prep-pilot.mdc) enforces this; state your track at the start of each chat.

**Frontend**

- `src/app/` except `src/app/api/`
- `src/components/`
- `src/lib/analytics.ts` and its tests
- `docs/tasks-frontend.md`

**Backend**

- `prisma/` (schema, migrations, seed) and `docker-compose.yml`
- `src/app/api/`
- `src/lib/queries/`, `src/lib/llm/`, `src/lib/pdf.ts`, `src/lib/email.ts`
- `fixtures/llm/` and the demo lesson PDF
- `docs/tasks-backend.md`

**Shared: change only after telling the other person**

- `src/lib/schemas.ts` and `src/lib/schemas.test.ts`
- `fixtures/views/`
- `package.json` and the lockfile
- `.env.example`, `docs/DESIGN.md`, `.cursor/rules/`

The backend imports `analytics.ts` but never edits it; it takes and returns plain shapes from `schemas.ts`, with no database access.

## Shared contract

### Contents of `schemas.ts`

The file is drafted and must be read and agreed by both people before splitting.

1. Enumerations: finding types, mastery bands, lesson status, assessment kind and status, verdicts.
2. Building blocks: `StudentRef`, `ConceptRef`, `Question`, `QuestionOption`.
3. LLM output shapes: `LlmAnalysis`, `LlmDraftFix`, `LlmAssessment`, `LlmPreInsights`, `LlmPostInsights`. Used only inside the backend track.
4. Analytics inputs: `QuizEvidence`, `SectionEvidence`, `AnswerRecord`.
5. Analytics outputs: `MasteryCell`, `Participation`, `GapGroup`, `CheckIn`, `ClassStats`, `PredictedDifficulty`, `ActualDifficulty`, `DifficultyComparison`, `PrePostChange`, `Misconception`.
6. One view shape per screen, listed below.
7. A request and response shape per API route.

### Query functions: one per screen

| Function                             | Screen | Returns           | Mock file in `fixtures/views/`                    |
| ------------------------------------ | ------ | ----------------- | ------------------------------------------------- |
| `getCourses()`                       | 1      | `CoursesView`     | `courses.json`                                    |
| `getCourse(courseId)`                | 2      | `CourseView`      | `course.json`                                     |
| `getAnalysisView(lessonId)`          | 4      | `AnalysisView`    | `analysis.json`                                   |
| `getQuizBuilderView(lessonId, kind)` | 5      | `QuizBuilderView` | `quiz-builder-pre.json`, `quiz-builder-post.json` |
| `getInsightsView(lessonId)`          | 6      | `InsightsView`    | `insights.json`                                   |
| `getResultsView(lessonId)`           | 7      | `ResultsView`     | `results.json`                                    |
| `getStudentQuiz(assessmentId)`       | 8, 9   | `StudentQuizView` | `student-quiz.json`                               |

Screen 3 has no read.

### API routes: 11, all writes

Every failure returns `ApiError` (`{ error }`) with a 4xx or 5xx status.

| Route                                  | Request                                                                           | Response                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `POST /api/courses`                    | `CreateCourseRequest`                                                             | `CreateCourseResponse`                                        |
| `POST /api/courses/[id]/students`      | `AddStudentsRequest` (the pasted text)                                            | `AddStudentsResponse` (added, and skipped lines with reasons) |
| `POST /api/courses/[id]/lessons`       | multipart form: `title`, `objectives`, and `file` or `text`                       | `CreateLessonResponse`, after extraction and analysis         |
| `PATCH /api/findings/[id]`             | `UpdateFindingRequest`                                                            | `UpdateFindingResponse`                                       |
| `POST /api/findings/[id]/draft`        | none                                                                              | `DraftFindingResponse`, also stored                           |
| `POST /api/lessons/[id]/assessments`   | `GenerateAssessmentRequest` (kind, and for the pre-quiz the ticked prerequisites) | `GenerateAssessmentResponse`, after generation                |
| `PATCH /api/assessments/[id]`          | `UpdateAssessmentRequest` (the questions to keep, or a new status)                | `UpdateAssessmentResponse`                                    |
| `POST /api/assessments/[id]/send`      | none                                                                              | `SendAssessmentResponse`                                      |
| `POST /api/assessments/[id]/identify`  | `IdentifyStudentRequest`                                                          | `IdentifyStudentResponse`; 404 if the ID is not on the roster |
| `POST /api/assessments/[id]/responses` | `SubmitResponsesRequest`                                                          | `SubmitResponsesResponse` (the student's feedback)            |
| `POST /api/lessons/[id]/insights`      | `GenerateInsightsRequest`                                                         | `GenerateInsightsResponse`, also cached                       |

### Rules both sides rely on

- **Lesson status** is derived from the lesson's quizzes, not stored: Analysed, Pre-quiz open, Ready to teach, Post-quiz open, Complete.
- **Numbers are always live.** Every query computes its statistics from current responses.
- **Recommendations are cached.** They are generated only when the teacher clicks the button, and stored with the number of responses they were based on. If more responses arrive, the screen shows a Refresh button.
- **"I don't know"** is sent and stored as a `null` selection.
- **Questions are edited as a whole list.** The builder sends every question it wants to keep; one left out is deleted. Editing is only allowed while the quiz is a draft.
- **Student feedback does not reveal the correct answer,** only why the chosen answer was wrong.

### Contract test

`npm test` runs [src/lib/schemas.test.ts](../src/lib/schemas.test.ts), which checks that every JSON file under `fixtures/` is listed there and parses against its schema. Add a line to its list when you add a fixture file.

## Frontend track

### Build order

1. View fixtures, app shell, lesson workspace layout and stepper (hour 1-2).
2. `analytics.ts` with tests. Due by hour 8, because the backend's insights and results queries call it.
3. Screens 1, 2, 3.
4. Screen 4, then screen 5.
5. Screens 8 and 9.
6. Screen 6, then screen 7.

### Rules, no LLM (`src/lib/analytics.ts`)

Pure functions, so they can be unit tested and explained to judges. No clustering or trained model: with about 24 students and a handful of concepts, thresholds are more stable and easier to explain. Every threshold below is a named constant at the top of the file, so it can be tuned in one place.

- **Mastery** per student per concept = share correct: `secure` at 80% or more, `developing` at 50-79%, `gap` below 50%. "I don't know" counts as incorrect. With two questions this is 2, 1 or 0 correct.
- **Readiness groups** by a student's average share correct across prerequisites: Needs support below 50%, On track 50-79%, Ready to extend 80% or more.
- **Gap groups** = one group per prerequisite, listing every student with a gap in it. A student can be in several.
- **Participation** = who on the roster has submitted and who has not. All class rates use those who answered.
- **Check-in list** before the lesson = students with a gap in two or more prerequisites, plus those who did not answer. After the lesson = students whose pre-quiz gap on a retested prerequisite is still a gap.
- **Predicted difficulty** per objective = `0.5 * materialRisk + 0.5 * classGapRate`.
  - `materialRisk` = the highest severity among findings the teacher has not dismissed, in the sections teaching that objective, divided by 3. Zero if there are none.
  - `classGapRate` = the average gap rate across the prerequisites those sections rely on.
  - Buckets: low below 0.34, medium 0.34 to 0.66, high 0.67 or more.
- **Actual difficulty** per objective = share of wrong answers on its post-quiz questions, in the same three buckets.
- **Verdict** = confirmed when the two buckets match, missed when actual is higher, overestimated when actual is lower.
- **Weak prerequisites**, retested in the post-quiz = those where at least 25% of answering students had a gap, at most three. If none reach 25%, the one with the highest gap rate.
- **Pre/post change** = class mastery on each retested prerequisite, pre-quiz vs post-quiz.
- **Misconceptions** = most-chosen wrong options, by their labels. "I don't know" is reported separately as "not yet learned", not as a misconception.

### Done means

A screen is done when it works with `DATA_MOCK=1`, shows loading, empty and error states, and its step in the demo script passes.

## Backend track

### Build order

1. Docker Compose, Prisma schema and first migration, query functions returning fixtures, stub versions of all 11 routes (hour 1-3).
2. Demo lesson PDF, then the model check (see Models).
3. Real routes and queries in demo order: courses and roster; lesson upload and analysis; findings accept, dismiss and draft; quiz generate, edit, publish and send; identify and responses; insights; results.
4. Seed script.

### Data model (`prisma/schema.prisma`)

- `Course` - name
- `Student` - courseId, studentCode (the ID they type, unique per course), name, email
- `Lesson` - courseId, order, title, objectives, rawText
- `Section` - lessonId, order, title, text
- `Concept` - lessonId, name, kind (`prerequisite` or `objective`)
- `SectionConcept` - which concepts a section relies on or teaches
- `Finding` - sectionId, type, severity 1-3, explanation, suggestion, teacherStatus (`open`, `accepted`, `dismissed`), draft (the drafted fix, empty until requested)
- `Assessment` - lessonId, kind (`pre` or `post`), status (`draft`, `open`, `closed`)
- `Question` - assessmentId, conceptId, prompt, options, correctIndex, and for each wrong option a misconception label and a one-line explanation
- `Response` - studentId, questionId, selectedIndex (empty means "I don't know"), correct
- `Insight` - lessonId, phase (`pre`, `post`, or `bridge` for the stretch review guide), cached LLM output, response count it was based on

Students belong to the course, so their results carry from one lesson to the next. Only the backend person changes the schema; each change is a committed migration.

Finding types map one-to-one to the concept brief: `unexplained_concept`, `missing_prerequisite`, `concept_density`, `needs_example`, `abrupt_transition`, `simplify`.

### LLM calls (`src/lib/llm/`)

**Core (5)**

- `analyzeMaterial(text, objectives)` - sections, concepts, section-concept links, findings
- `draftFix(finding, sectionText)` - the example, recap paragraph, or rewrite that resolves one accepted finding
- `generateAssessment(concepts, kind)` - two multiple-choice questions per concept. Each wrong option carries the misconception it reveals and a one-line explanation for the student, so student feedback needs no extra LLM call. The pre-quiz covers the prerequisites the teacher left ticked. The post-quiz covers the objectives and retests the weak prerequisites, which is what makes "what changed since the pre-quiz" measurable.
- `generatePreInsights(analysis, classStats)` - three to five ranked recommendations, each with a target (section, group or concept), an action, and the evidence it rests on. Any that name a section or concept that does not exist are dropped.
- `generatePostInsights(predicted, actual, prePostChange, misconceptions)` - next-lesson notes. The rules decide each verdict; the LLM only explains the likely cause and the change for next time.

**Stretch (2)**

- `generateReviewGuide(previousLessonResults, newAnalysis)` - for the teacher: what to recap and which leftover gaps the new PDF depends on. Shown as a panel at the top of screen 4 when the course has an earlier lesson with post-quiz results. A student handout version is the last stretch item.
- `generateGroupExercises(group, concepts)` - a short recap exercise for a gap group and a harder one for Ready to extend, shown on screen 6.

For the first lesson in a course there is no class data before the pre-quiz, so the analysis on screen 4 comes from the material alone.

Setting `LLM_MOCK=1` makes each function return a saved file from `fixtures/llm/` (`analysis.json`, `draft-fix.json`, `assessment-pre.json`, `assessment-post.json`, `pre-insights.json`, `post-insights.json`), which gives the demo a fallback if the API fails. Those files are replaced with the chosen model's real outputs once the prompts are settled.

### Models

Two settings in `.env`, each written as `provider:model-id` and read in one place, `src/lib/llm/models.ts`. Providers: `google`, `anthropic`, `openai`.

- `LLM_MODEL_STRONG` - used by `analyzeMaterial` and `generateAssessment`. Analysis needs judgement over a long document, and a wrong answer key in a quiz corrupts every number downstream.
- `LLM_MODEL_LIGHT` - used by `draftFix`, `generatePreInsights` and `generatePostInsights`, where the numbers are already computed.

Choices, checked 28 Nov 2026 (prices per million tokens, input / output; confirm model IDs and limits at setup):

- **Development, free:** Google Gemini API free tier (Gemini 4 Hydrogen or Gemini 3.8 Flash) for both settings. No card needed. Limits are per project, so each person creates their own key. Free-tier content can be used to improve Google's products, which is acceptable because no student names are sent.
- **Demo, paid:** a mid-tier model for `LLM_MODEL_STRONG`: Claude Sonnet 5.5 or GPT-6.2 Sol at $2 / $10, or Gemini 4 Carbon ($2 / $10 until 30 Nov, then $4 / $20). Estimated 20 to 30 cents per full lesson run, so $10 to $20 of credit covers the hackathon. The backend person holds this key. `LLM_MODEL_LIGHT` can stay on the free tier.
- **Not suitable as the main provider:** Groq's free tier allows 8,000 tokens a minute, too little to analyse a whole PDF in one call; OpenRouter's free models allow 50 requests a day.

**Model check, hour 3-4:** run the sorting PDF through the free Gemini model and one paid model, compare the findings and quiz questions side by side, and set `LLM_MODEL_STRONG` from the result. Check every generated answer key by hand.

### Demo lesson PDF

An "Introduction to Sorting Algorithms" lesson, stored in `fixtures/lesson/`. The model check, the LLM fixtures and the demo all depend on it, so it is needed by hour 3. It should contain a few deliberate weaknesses for the analysis to find, such as a section that introduces several new ideas at once and a concept used before it is explained.

### Seed (`prisma/seed.ts`)

A demo course, a roster of about 24 students, and one finished lesson with pre-quiz and post-quiz responses, as a fallback for the demo.

### Done means

A route or query is done when its real output parses against its shape in `schemas.ts`, it has a Vitest test against a seeded database, and the screen that uses it works with `DATA_MOCK` off.

## Working together

- **Repository:** local for now, on the `main` branch. Add a private remote that both people can push to before splitting. `.env` is never committed; [.env.example](../.env.example) lists every setting.
- **Branches:** one short branch per task, merged into `main` as soon as it passes its check, with no review step. Pull `main` before starting each task.
- **Dependencies:** all packages and shadcn components are already installed. Adding one later means telling the other person first, because it changes a shared file.
- **Cursor rule:** one always-applied rule tells every agent to read this document, lists the file ownership above, and forbids edits outside the current person's track.
- **Formatting:** a committed Prettier config, so two agents do not reformat each other's code. Run `npm run format` before committing.
- **Task lists:** one file per track, one owner each, so ticking off work never conflicts.
- **Setup:** the [README](../README.md) gives the commands for a fresh clone.
- **Changing the contract:** if a shape in `schemas.ts` is wrong, say so immediately, change the schema and its fixture in one commit, and both pull.

## Timeline

- **0-1, together on one machine:** read `schemas.ts` line by line against the screens and fix it; agree the demo lesson PDF; add the remote. The repository, dependencies and tooling are already in place.
- **1-3, apart:** frontend writes view fixtures and the app shell; backend sets up the database, mock query functions and stub routes.
- **3-8:** frontend builds screens and `analytics.ts` on mock data; backend runs the model check, then builds real routes and queries in demo order.
- **8-16:** connect screens to real data one at a time, in demo order, as each backend piece lands. First full demo run at hour 16.
- **16-20:** fix what the demo run exposed; stretch items only if the core flow passes the demo script.
- **20-24:** polish, demo rehearsal, feature freeze at hour 22.

**Cut order if time runs short:** all stretch items, then email sending (use "Copy link"), then "Draft this", then question editing, then accept/dismiss persistence, then live post-quiz taking (use seeded responses, as the brief allows). Student feedback and the "I don't know" option stay: both are small and come from data the quiz already holds.

## Testing

- **Analytics (frontend):** Vitest with hand-built response sets covering each mastery band, "I don't know" answers, readiness and gap groups, students who did not answer, both check-in lists, each verdict, weak-prerequisite selection, and pre/post change.
- **Contract (both):** every file in `fixtures/` must parse against its shape in `schemas.ts`. The same shapes validate live LLM output, with one retry on failure.
- **Routes and queries (backend):** one Vitest test each against a seeded database.
- **Demo script (both):** create a course, paste the roster, add lesson 1 and upload the sorting PDF, review the analysis, accept a finding and draft its fix, generate and publish the pre-quiz, send the link, two phones open it, enter student IDs and see their feedback, open insights, generate recommendations, publish the post-quiz, open results and next-lesson notes. Run end to end at hours 16 and 22.

## Open point: hosting

The emailed link is built from an `APP_URL` setting, so that address must be reachable from students' phones. Two ways to get there, and because the database is only a `DATABASE_URL`, switching between them needs no code change:

- **Default: one laptop.** The app and the Docker PostgreSQL run on one machine; students reach it over the same network or a tunnel.
- **Hosted.** Deploy the app to a host such as Vercel and point `DATABASE_URL` at a hosted PostgreSQL. Run `prisma migrate deploy` and the seed against it once.

Decide before hour 16, so the hosted route gets a full run of the demo script if it is chosen.
