# Prep Pilot

Helps a teacher review a lesson's material, find out what the class already knows, and compare what was predicted to be hard with what students actually struggled on. Built for a 24-hour hackathon (theme: Enrich Teaching).

- **Design and contract:** [docs/DESIGN.md](docs/DESIGN.md)
- **Visual system:** [docs/VISUAL.md](docs/VISUAL.md)
- **Task lists:** [docs/tasks-frontend.md](docs/tasks-frontend.md), [docs/tasks-backend.md](docs/tasks-backend.md), [docs/tasks-logic.md](docs/tasks-logic.md)
- **Shared data shapes:** [src/lib/schemas.ts](src/lib/schemas.ts)
- **Rules for coding agents:** [AGENTS.md](AGENTS.md)

## Current state

Scaffold only: the app shows a placeholder page. The database, query functions, API routes, screens, analytics rules and LLM functions are not built yet; they are the first items in the three task lists.

## Setup

Needs Node 24 or newer and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000.

That is all you need while `DATA_MOCK=1` in `.env`: in that mode the app is built to show canned data without a database.

The database is hosted on Supabase, so there is nothing to install. To use real data, ask the backend person for the connection string, put it in `.env` as `DATABASE_URL`, and set `DATA_MOCK=0`. The backend person adds the remaining commands (generate the Prisma client, seed) here once the database exists.

## Commands

| Command             | What it does                                       |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Start the app in development mode                  |
| `npm run build`     | Production build                                   |
| `npm test`          | Run the tests, including the fixture contract test |
| `npm run lint`      | ESLint                                             |
| `npm run typecheck` | TypeScript check without building                  |
| `npm run format`    | Format every file with Prettier                    |

Run format, lint, typecheck and test before committing.

## Working in three tracks

Three people build this in parallel, each on their own machine:

| Track    | What it covers                                                  | Task list                                        |
| -------- | --------------------------------------------------------------- | ------------------------------------------------ |
| Frontend | The nine screens and the look                                   | [docs/tasks-frontend.md](docs/tasks-frontend.md) |
| Backend  | Database, the data each screen reads, API routes, email, seed   | [docs/tasks-backend.md](docs/tasks-backend.md)   |
| Logic    | The rules that turn answers into numbers, and the LLM functions | [docs/tasks-logic.md](docs/tasks-logic.md)       |

Each person edits only their own folders, listed under "File ownership" in the design document. At the start of every chat with a coding agent, say which track you are on. [AGENTS.md](AGENTS.md) keeps the agent inside it, and both Cursor and Antigravity read that file.

Shared files (`src/lib/schemas.ts`, `fixtures/views/`, `package.json`, `.env.example`, `AGENTS.md`) change only after telling the other two people.

The two mock switches in `.env`, `DATA_MOCK=1` and `LLM_MOCK=1`, are what let each track run before the other two are finished. Both are due by hour 3.
