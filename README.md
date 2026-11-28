# Prep Pilot

Helps a teacher review a lesson's material, find out what the class already knows, and compare what was predicted to be hard with what students actually struggled on. Built for a 24-hour hackathon (theme: Enrich Teaching).

- **Design and contract:** [docs/DESIGN.md](docs/DESIGN.md)
- **Task lists:** [docs/tasks-frontend.md](docs/tasks-frontend.md), [docs/tasks-backend.md](docs/tasks-backend.md)
- **Shared data shapes:** [src/lib/schemas.ts](src/lib/schemas.ts)

## Current state

Scaffold only: the app shows a placeholder page. The database, query functions, API routes and screens are not built yet; they are the first items in the two task lists.

## Setup

Needs Node 24 or newer and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000.

Once the backend foundation lands, setup will also need Docker, to start PostgreSQL, run the migrations and seed the demo data. The backend person adds those commands here.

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

## Working in two tracks

Two people build this in parallel: one on the frontend, one on the backend. Each edits only their own folders, listed under "File ownership" in the design document. At the start of a Cursor chat, say which track you are on; the rule in `.cursor/rules/` keeps the agent inside it.

Shared files (`src/lib/schemas.ts`, `fixtures/views/`, `package.json`, `.env.example`) change only after telling the other person.
