<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Prep Pilot team rules

Three people build this in parallel, each with their own coding agent, on three tracks: **frontend**, **backend** and **logic**. Read `docs/DESIGN.md` before writing code. If the user has not said which track this chat is for, ask before editing anything.

### Stay in your track

| Track    | May edit                                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | `src/app/**` except `src/app/api/**`, `src/components/**`, `docs/tasks-frontend.md`                                                                                           |
| Backend  | `prisma/**`, `prisma.config.ts`, `docker-compose.yml`, `src/app/api/**`, `src/lib/queries/**`, `src/lib/db.ts`, `src/lib/pdf.ts`, `src/lib/email.ts`, `docs/tasks-backend.md` |
| Logic    | `src/lib/analytics.ts`, `src/lib/analytics.test.ts`, `src/lib/llm/**`, `fixtures/llm/**`, `fixtures/lesson/**`, `scripts/**`, `docs/tasks-logic.md`                           |

Shared files: `src/lib/schemas.ts`, `src/lib/schemas.test.ts`, `fixtures/views/**`, `package.json`, `package-lock.json`, `.env.example`, `AGENTS.md`, `README.md`, `docs/DESIGN.md`, `docs/VISUAL.md`.

Do not change a shared file, or a file in another track, without the user confirming that the other two people have been told. If a task seems to need it, stop and say so.

Tick items off in your own track's task list as you finish them.

### Per track

- **Frontend:** follow `docs/VISUAL.md` for every colour, radius and state. Pages read through one query function in `src/lib/queries/` and never import Prisma. Writes go through `fetch` to `src/app/api/`.
- **Backend:** only this track changes the Prisma schema, and every change is a committed migration. Call the logic track's functions; do not copy or edit them.
- **Logic:** plain TypeScript only. Nothing in this track imports Next.js, Prisma, `src/app/**` or `src/lib/queries/**`. Functions take and return the shapes in `src/lib/schemas.ts`. Keep exported signatures stable once the backend uses them.

### Contract

- Every shape that crosses between tracks is a Zod schema in `src/lib/schemas.ts`. Import types from there; do not redeclare them.
- Changing a schema means changing its fixture in `fixtures/` in the same commit. `npm test` checks every fixture against its schema.
- `DATA_MOCK=1` and `LLM_MOCK=1` must keep working: they let each track build without the others, and they are the demo fallback.

### Data rules

- Never add `"use cache"`. Quiz numbers must be live on every request.
- A page that reads data or `params` needs a Suspense boundary above it. `src/app/loading.tsx` provides one; do not delete it.
- LLM calls receive class-level numbers and quiz content, never student names or ids.
- Statistics come from `src/lib/analytics.ts`. An LLM never calculates a number.
- UI wording: "instructional risk indicators", not a measurement of cognitive load. Show counts ("1 of 2 correct") next to every band or percentage.

### Before committing

Run `npm run format`, `npm run lint`, `npm run typecheck` and `npm test`. Do not add a dependency or a shadcn component without the user confirming the other two people know: it changes shared files.
