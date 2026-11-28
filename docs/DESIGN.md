# Prep Pilot MVP: UI and Implementation Design

Prep Pilot helps a teacher review a lesson's material, find out what the class already knows, and compare what was predicted to be hard with what students actually struggled on.

This document is the contract for a 24-hour, three-person build. The work is split into three tracks, one person each, that meet at the shapes in [src/lib/schemas.ts](../src/lib/schemas.ts):

- **Frontend track:** the nine screens. Tasks: [tasks-frontend.md](tasks-frontend.md).
- **Backend track:** the database, the data each screen reads, and the API routes. Tasks: [tasks-backend.md](tasks-backend.md).
- **Logic track:** the rules that turn quiz answers into numbers, and the LLM functions. Plain TypeScript with no screens, routes or database. Tasks: [tasks-logic.md](tasks-logic.md).

Colours, spacing and component states are in [VISUAL.md](VISUAL.md). Rules for coding agents are in [AGENTS.md](../AGENTS.md).

## Scope

- **In:** one teacher (no login), courses containing ordered lessons, a student roster per course entered by the teacher, PDF or pasted-text upload, multiple-choice quizzes only, rule-based student profiles, feedback to students on their answers, drafted fixes for accepted findings, one lesson run live end to end in the demo.
- **Stretch, in this order:** teacher-facing review guide that bridges the previous lesson into a new one; exercises per student group; printable one-page lesson brief; student-facing version of the review guide.
- **Later, only after the core flow passes the demo script:** teacher login through Supabase Auth. Students keep typing their ID either way. Until then nothing in the code assumes a signed-in user.
- **Out:** student accounts, student dashboard, slide (pptx) parsing, free-text answers, lesson versioning, LMS integration, clustering or any other trained model.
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

Everything below is already installed. Adding a package or a UI component later changes shared files, so tell the other two people first.

- **App:** Next.js 16.4 (App Router, TypeScript, `src/` folder), React 19, npm.
- **UI:** Tailwind 4, shadcn/ui (base-nova style, built on Base UI), `lucide-react` icons, Recharts for charts. Components installed in [src/components/ui/](../src/components/ui/): button, dialog, card, badge, input, textarea, label, tabs, table, sheet (the side drawer), progress, sonner (toasts), skeleton. The look is specified in [VISUAL.md](VISUAL.md).
- **Database:** PostgreSQL through Prisma 7.10, reached only through `DATABASE_URL`. Installed: `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, plus `dotenv` and `tsx` for the config and seed scripts. The database is hosted on Supabase, used as plain PostgreSQL: one shared development project for all three people, so nobody installs a database. The app talks to it only through Prisma; the Supabase client library is not installed. See "Database on Supabase" under the backend track.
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

## How the three tracks meet

```mermaid
flowchart LR
  subgraph fe [Frontend track]
    Screens[ScreensAndComponents]
  end
  subgraph be [Backend track]
    Queries[QueryFunctions]
    Routes[ApiRoutes]
    Db[PrismaAndPostgres]
  end
  subgraph logic [Logic track]
    Analytics[AnalyticsRules]
    Llm[LlmFunctions]
  end
  Contract[SchemasAndFixtures]
  Screens -->|"read: one call per screen"| Queries
  Screens -->|"write: fetch"| Routes
  Queries --> Db
  Routes --> Db
  Queries -->|"answers in, numbers out"| Analytics
  Routes -->|"text and numbers in, checked object out"| Llm
  Contract -.-> Screens
  Contract -.-> Queries
  Contract -.-> Routes
  Contract -.-> Analytics
  Contract -.-> Llm
```

- **Reads:** each screen makes one call to a query function in `src/lib/queries/`. Pages never import Prisma.
- **Writes:** screens call the API routes with `fetch`.
- **Logic is called, and calls nothing.** The analytics rules and the LLM functions take plain shapes and return plain shapes. They never import Next.js, Prisma or anything under `src/app/`. Only the backend calls them: the frontend never does.
- **Every shape that crosses a line** is a Zod schema in [src/lib/schemas.ts](../src/lib/schemas.ts).
- **Mock first, in two places.** With `DATA_MOCK=1`, every query function returns its file from `fixtures/views/` and every route returns a canned response. With `LLM_MOCK=1`, every LLM function returns its file from `fixtures/llm/`. Real versions replace these behind the same signatures.

### What each track needs from the others

Nobody waits, as long as these four hand-overs land on time.

| Who needs it | What                                                                                              | From     | By     |
| ------------ | ------------------------------------------------------------------------------------------------- | -------- | ------ |
| Backend      | The view fixtures, to return in mock mode                                                         | Frontend | Hour 2 |
| Frontend     | Query functions and routes in mock mode                                                           | Backend  | Hour 3 |
| Backend      | The five LLM functions in mock mode, and the analytics function names, both with final signatures | Logic    | Hour 3 |
| Backend      | `analytics.ts` complete and tested                                                                | Logic    | Hour 8 |

The logic track needs nothing from the other two except `schemas.ts`.

## File ownership

Each person, and each person's coding agent, edits only their own folders. [AGENTS.md](../AGENTS.md) carries the same lists for the agents; state your track at the start of each chat.

**Frontend**

- `src/app/` except `src/app/api/`
- `src/components/`
- `docs/tasks-frontend.md`

**Backend**

- `prisma/` (schema, migrations, seed) and `prisma.config.ts`
- `src/app/api/`
- `src/lib/queries/`, `src/lib/db.ts`, `src/lib/pdf.ts`, `src/lib/email.ts`
- `docs/tasks-backend.md`

**Logic**

- `src/lib/analytics.ts` and `src/lib/analytics.test.ts`
- `src/lib/llm/`
- `fixtures/llm/` and `fixtures/lesson/` (the demo lesson PDF)
- `scripts/` (the model check)
- `docs/tasks-logic.md`

**Shared: change only after telling the other two people**

- `src/lib/schemas.ts` and `src/lib/schemas.test.ts`
- `fixtures/views/` (the frontend person writes these first)
- `package.json` and the lockfile
- `.env.example`, `AGENTS.md`, `README.md`, `docs/DESIGN.md`, `docs/VISUAL.md`

## Shared contract

### Contents of `schemas.ts`

The file is drafted and must be read and agreed by all three people before splitting.

1. Enumerations: finding types, mastery bands, lesson status, assessment kind and status, verdicts.
2. Building blocks: `StudentRef`, `ConceptRef`, `Question`, `QuestionOption`.
3. LLM output shapes: `LlmAnalysis`, `LlmDraftFix`, `LlmAssessment`, `LlmPreInsights`, `LlmPostInsights`. Produced by the logic track, stored by the backend. The frontend never sees them.
4. Analytics inputs: `QuizEvidence`, `SectionEvidence`, `AnswerRecord`. Built by the backend from the database.
5. Analytics outputs: `MasteryCell`, `Participation`, `GapGroup`, `CheckIn`, `ClassStats`, `PredictedDifficulty`, `ActualDifficulty`, `DifficultyComparison`, `PrePostChange`, `Misconception`. Produced by the logic track.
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

### Rules all three tracks rely on

- **Lesson status** is derived from the lesson's quizzes, not stored: Analysed, Pre-quiz open, Ready to teach, Post-quiz open, Complete.
- **Numbers are always live.** Every query computes its statistics from current responses.
- **Recommendations are cached.** They are generated only when the teacher clicks the button, and stored with the number of responses they were based on. If more responses arrive, the screen shows a Refresh button.
- **"I don't know"** is sent and stored as a `null` selection.
- **Questions are edited as a whole list.** The builder sends every question it wants to keep; one left out is deleted. Editing is only allowed while the quiz is a draft.
- **Student feedback does not reveal the correct answer,** only why the chosen answer was wrong.

### Contract test

`npm test` runs [src/lib/schemas.test.ts](../src/lib/schemas.test.ts), which checks that every JSON file under `fixtures/` is listed there and parses against its schema. Add a line to its list when you add a fixture file.

## Frontend track

All nine screens, the shared components, and the look.

### Build order

1. View fixtures in `fixtures/views/` (due hour 2, the backend's mock mode returns them).
2. Theme tokens from [VISUAL.md](VISUAL.md) in `src/app/globals.css`, app shell, lesson workspace layout and stepper.
3. Screens 1, 2, 3.
4. Screen 4, then screen 5.
5. Screens 8 and 9.
6. Screen 6, then screen 7.

### Done means

A screen is done when it works with `DATA_MOCK=1`, follows VISUAL.md, shows loading, empty and error states, and its step in the demo script passes.

## Backend track

The database, the seven query functions, the eleven routes, PDF text extraction, email and the seed.

### Build order

1. Supabase project, Prisma schema and first migration, query functions returning fixtures, stub versions of all 11 routes (hour 1-3).
2. Real routes and queries in demo order: courses and roster; lesson upload and analysis; findings accept, dismiss and draft; quiz generate, edit, publish and send; identify and responses; insights; results.
3. Seed script.

Routes call the logic track's LLM functions from the start. Those return fixtures until the logic person switches them to live calls, with no change on the backend side. The insights and results queries call `analytics.ts`, which is complete by hour 8; they come last in demo order.

### Database on Supabase

The backend person creates one free Supabase project for development and owns it.

- **Connection string:** in the project dashboard, press Connect and copy the **Session pooler** string (it ends in port 5432). That one string goes in `DATABASE_URL` and serves both the app and Prisma's migrations. Do not use the "Direct connection" string: on the free plan it only works over IPv6, which many networks lack.
- **Password:** choose a database password of letters and digits only, so it needs no escaping inside the URL.
- **Sharing it:** the string contains the password. Send it to the other two privately; it goes in each person's `.env` and nowhere else.
- **Turn off the Data API:** Supabase also publishes every table through its own web API. This app does not use it, and the roster holds student names and emails, so switch it off straight after creating the project: **Integrations → Data API → Overview → turn “Enable Data API” off** (older dashboards: Project Settings → Data API). Prisma connects to the database directly and is not affected.
- **One person changes the database:** only the backend person runs `prisma migrate dev` and the seed. The other two run `npx prisma generate` after pulling a schema change, and nothing else.
- **Everyone sees the same rows.** A course created by one person appears for all three. Say so before re-running the seed or resetting, because it wipes what the others were testing with.
- **Who needs the string when:** the backend person from hour 1. The frontend and logic people only once they turn `DATA_MOCK` off, from about hour 8.
- **Tests** run against this shared database, so each test creates its own course and deletes it afterwards.

None of this has been run against a real Supabase project yet; it follows Supabase's Prisma guide as of 28 November 2026. If `prisma migrate dev` fails there, `prisma db push` is an acceptable fallback for a 24-hour build.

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

### Seed (`prisma/seed.ts`)

A demo course, a roster of about 24 students, and one finished lesson with pre-quiz and post-quiz responses, as a fallback for the demo. The lesson content comes from the logic track's files in `fixtures/llm/`.

### Done means

A route or query is done when its real output parses against its shape in `schemas.ts`, it has a Vitest test against a seeded database, and the screen that uses it works with `DATA_MOCK` off.

## Logic track

The rules and the LLM functions. Everything here is plain TypeScript checked by `npm test` or by a script, with no Next.js, no database and no screens.

### Build order

1. Demo lesson PDF, then the six files in `fixtures/llm/` written by hand from it.
2. The five LLM functions in `src/lib/llm/index.ts` with their final signatures, returning the fixtures; and the exported function names of `analytics.ts` with their final signatures (the bodies may throw). Due hour 3, so the backend can call both.
3. `analytics.ts` with tests. Due hour 8.
4. Model check (see Models), then live versions of `analyzeMaterial` and `generateAssessment`.
5. Live versions of `draftFix`, `generatePreInsights` and `generatePostInsights`.
6. Replace the hand-written fixtures with the chosen model's real outputs.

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
- **Class statistics** = the numbers above with every student name and id removed, as `ClassStats`. This is the only class data an LLM function receives.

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

Setting `LLM_MOCK=1` makes each function return a saved file from `fixtures/llm/` (`analysis.json`, `draft-fix.json`, `assessment-pre.json`, `assessment-post.json`, `pre-insights.json`, `post-insights.json`), which gives the demo a fallback if the API fails. Live output is checked against the same shapes, with one retry on failure.

### Models

Two settings in `.env`, each written as `provider:model-id` and read in one place, `src/lib/llm/models.ts`. Providers: `google`, `anthropic`, `openai`.

- `LLM_MODEL_STRONG` - used by `analyzeMaterial` and `generateAssessment`. Analysis needs judgement over a long document, and a wrong answer key in a quiz corrupts every number downstream.
- `LLM_MODEL_LIGHT` - used by `draftFix`, `generatePreInsights` and `generatePostInsights`, where the numbers are already computed.

Choices, checked 28 Nov 2026 (prices per million tokens, input / output; confirm model IDs and limits at setup):

- **Development, free:** Google Gemini API free tier (Gemini 4 Hydrogen or Gemini 3.8 Flash) for both settings. No card needed. Limits are per project, so each person creates their own key. Free-tier content can be used to improve Google's products, which is acceptable because no student names are sent.
- **Demo, paid:** a mid-tier model for `LLM_MODEL_STRONG`: Claude Sonnet 5.5 or GPT-6.2 Sol at $2 / $10, or Gemini 4 Carbon ($2 / $10 until 30 Nov, then $4 / $20). Estimated 20 to 30 cents per full lesson run, so $10 to $20 of credit covers the hackathon. The logic person needs this key for the model check and the demo machine needs it for the demo; pass it on privately, never through the repository. `LLM_MODEL_LIGHT` can stay on the free tier.
- **Not suitable as the main provider:** Groq's free tier allows 8,000 tokens a minute, too little to analyse a whole PDF in one call; OpenRouter's free models allow 50 requests a day.

**Model check, hour 3-5:** a script in `scripts/` runs the sorting PDF through the free Gemini model and one paid model. Compare the findings and quiz questions side by side, and set `LLM_MODEL_STRONG` from the result. Check every generated answer key by hand.

### Demo lesson PDF

An "Introduction to Sorting Algorithms" lesson, stored in `fixtures/lesson/`. The LLM fixtures, the model check, the seed and the demo all depend on it, so it is the first thing this track produces. It should contain a few deliberate weaknesses for the analysis to find, such as a section that introduces several new ideas at once and a concept used before it is explained.

### Done means

- An analytics function is done when its Vitest cases pass.
- An LLM function is done when its fixture parses, its live output on the demo lesson parses against its shape, and a person has read that output. For quizzes, that includes checking every answer key.

## Working together

- **Repository:** the GitHub repository at `origin`, on the `main` branch. All three people need push access. `.env` is never committed; [.env.example](../.env.example) lists every setting.
- **Branches:** one short branch per task, merged into `main` as soon as it passes its check, with no review step. Pull `main` before starting each task.
- **Dependencies:** all packages and shadcn components are already installed. Adding one later means telling the other two people first, because it changes a shared file.
- **Agent rules:** [AGENTS.md](../AGENTS.md) tells every coding agent to read this document, lists the file ownership above, and forbids edits outside the current person's track. Cursor and Antigravity both read that file, so it works whichever tool a person uses.
- **Agent budgets differ.** Two people work in Cursor on a paid plan and one works in Antigravity on a free tier. The logic track is sized for the smallest budget: it has the fewest files, it avoids Next.js 16 and Prisma 7 (where an agent spends requests re-learning changed APIs), its work is checked by `npm test` or a script instead of by clicking through screens, and prompt tuning is mostly a person reading output. If that budget runs out, one of the other two takes a single named task from [tasks-logic.md](tasks-logic.md) after saying so.
- **Formatting:** a committed Prettier config, so three agents do not reformat each other's code. Run `npm run format` before committing.
- **Task lists:** one file per track, one owner each, so ticking off work never conflicts.
- **Setup:** the [README](../README.md) gives the commands for a fresh clone.
- **Changing the contract:** if a shape in `schemas.ts` is wrong, say so immediately, change the schema and its fixture in one commit, and everyone pulls.
- **Rebalancing:** at hours 8 and 16, compare the three task lists. Whoever is furthest ahead takes the next unstarted item from whoever is furthest behind.

## Timeline

- **0-1, together on a call:** read `schemas.ts` line by line against the screens and fix it; agree who takes which track. The repository, dependencies and tooling are already in place.
- **1-3, apart:**
  - Frontend: view fixtures, theme and app shell.
  - Backend: database, mock query functions and stub routes.
  - Logic: demo lesson PDF, LLM fixtures, LLM functions in mock mode, analytics signatures.
- **3-8:**
  - Frontend: screens 1 to 5 on mock data.
  - Backend: real routes and queries for courses, lesson upload, findings and quizzes.
  - Logic: `analytics.ts` with tests, the model check, live `analyzeMaterial` and `generateAssessment`.
- **8-16:** connect screens to real data one at a time, in demo order, as each backend piece lands.
  - Frontend: screens 8, 9, 6, 7.
  - Backend: student routes, insights, results, seed.
  - Logic: the remaining three live LLM functions, then real outputs into `fixtures/llm/`.
  - First full demo run at hour 16.
- **16-20:** fix what the demo run exposed; stretch items only if the core flow passes the demo script.
- **20-24:** polish, demo rehearsal, feature freeze at hour 22.

**Cut order if time runs short:** all stretch items, then email sending (use "Copy link"), then "Draft this", then question editing, then accept/dismiss persistence, then live post-quiz taking (use seeded responses, as the brief allows). Student feedback and the "I don't know" option stay: both are small and come from data the quiz already holds.

## Testing

- **Analytics (logic):** Vitest with hand-built response sets covering each mastery band, "I don't know" answers, readiness and gap groups, students who did not answer, both check-in lists, each verdict, weak-prerequisite selection, pre/post change, and class statistics containing no student name or id.
- **LLM functions (logic):** each fixture parses against its shape; live output is checked against the same shape, with one retry on failure.
- **Contract (all three):** every file in `fixtures/` must parse against its shape in `schemas.ts`.
- **Routes and queries (backend):** one Vitest test each against a seeded database.
- **Demo script (all three):** create a course, paste the roster, add lesson 1 and upload the sorting PDF, review the analysis, accept a finding and draft its fix, generate and publish the pre-quiz, send the link, two phones open it, enter student IDs and see their feedback, open insights, generate recommendations, publish the post-quiz, open results and next-lesson notes. Run end to end at hours 16 and 22.

## Open point: hosting

The database is already hosted, so this is only about where the app runs. The emailed link is built from an `APP_URL` setting, and that address must be reachable from students' phones. Two ways to get there:

- **Default: one laptop.** The app runs on one machine, talking to Supabase; students reach it over the same network or a tunnel. No change to the settings.
- **Deployed.** Deploy the app to a host such as Vercel. A host that runs each request in a short-lived function opens many database connections, so Supabase asks for two strings there: `DATABASE_URL` becomes the **Transaction pooler** string (port 6543, with `?pgbouncer=true` on the end) for the app, and a new `DIRECT_URL` holds the Session pooler string for migrations, with `prisma.config.ts` pointed at `DIRECT_URL`. This is the one hosting choice that needs a small backend change, and it is untested here.

**Demo data:** before the demo, either re-run the seed on the development project once everyone has stopped testing, or create a second free project for the demo and run `prisma migrate deploy` and the seed against it. The second is safer if people will still be fixing things during rehearsal.

Decide before hour 16, so the deployed route gets a full run of the demo script if it is chosen.
