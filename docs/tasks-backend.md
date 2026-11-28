# Backend tasks

Owner: the backend person. Details for every item are in [DESIGN.md](DESIGN.md). Tick items off here; the frontend person does not edit this file.

## Before splitting (together)

- [ ] Read `src/lib/schemas.ts` against the data model and routes and agree it with the frontend person
- [ ] Add a private remote and push `main`

## Foundation (hour 1-3)

- [ ] `docker-compose.yml` for PostgreSQL, using the credentials in `.env.example`
- [ ] Prisma schema, client setup and first migration
- [ ] `src/lib/queries/`: the seven query functions, returning `fixtures/views/` when `DATA_MOCK=1`
- [ ] Stub versions of all 11 routes that validate the request and return a canned response
- [ ] Update the README setup commands once the database runs

## LLM

- [ ] Demo lesson PDF in `fixtures/lesson/`, with a few deliberate weaknesses (needed by hour 3)
- [ ] `src/lib/llm/models.ts` reading `LLM_MODEL_STRONG` and `LLM_MODEL_LIGHT`
- [ ] Model check on the sorting PDF: free Gemini model against one paid model, every answer key checked by hand
- [ ] `analyzeMaterial`
- [ ] `generateAssessment` for `pre` and `post`
- [ ] `draftFix`
- [ ] `generatePreInsights`, dropping recommendations that name something that does not exist
- [ ] `generatePostInsights`
- [ ] `LLM_MOCK=1` fallback with `fixtures/llm/`, later replaced by the chosen model's real outputs
- [ ] One retry when live output fails its schema

## Real routes and queries, in demo order

- [ ] Courses and roster: `POST /api/courses`, `POST /api/courses/[id]/students`, `getCourses`, `getCourse`
- [ ] Lesson upload and analysis: `src/lib/pdf.ts`, `POST /api/courses/[id]/lessons`, `getAnalysisView`
- [ ] Findings: `PATCH /api/findings/[id]`, `POST /api/findings/[id]/draft`
- [ ] Quizzes: `POST /api/lessons/[id]/assessments`, `PATCH /api/assessments/[id]`, `getQuizBuilderView`
- [ ] Email: `src/lib/email.ts`, `POST /api/assessments/[id]/send`, logging when SMTP is not set
- [ ] Students: `getStudentQuiz`, `POST /api/assessments/[id]/identify`, `POST /api/assessments/[id]/responses` with one attempt per student
- [ ] Insights: `getInsightsView`, `POST /api/lessons/[id]/insights` for `pre` (needs `analytics.ts`, due hour 8)
- [ ] Results: `getResultsView`, `POST /api/lessons/[id]/insights` for `post`
- [ ] A Vitest test for each route and query against a seeded database

## Seed

- [ ] `prisma/seed.ts`: demo course, about 24 students, one finished lesson with pre-quiz and post-quiz responses

## Integration (from hour 8, with the frontend person)

- [ ] Each screen works with `DATA_MOCK` off, in demo order
- [ ] Hosting decision by hour 16
- [ ] Full demo script at hour 16
- [ ] Full demo script at hour 22

## Stretch, in order

- [ ] `generateReviewGuide` and the `bridge` insight
- [ ] `generateGroupExercises`
- [ ] Data for the printable lesson brief
- [ ] Student handout version of the review guide
