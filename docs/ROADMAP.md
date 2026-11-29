# Full system roadmap

This is the sequential build plan used for Prep Pilot (Phases A–D). Task ticks live in `tasks-backend.md`, `tasks-frontend.md`, and `tasks-logic.md`.

## Phase status

| Phase                                                   | Verdict |
| ------------------------------------------------------- | ------- |
| Merge Prisma                                            | Done    |
| **A** — foundation                                      | Done    |
| **B** — screens 1–5; real APIs; analytics               | Done    |
| **C** — students/insights/results/seed; screens 8–9–6–7 | Done    |
| **D** — demo + stretch + freeze                         | Done    |

## Models (locked)

- `LLM_MODEL_STRONG=google:gemini-3.5-flash`
- `LLM_MODEL_LIGHT=google:gemini-3.5-flash-lite`
- `fixtures/llm/` refreshed from live outputs; answer keys hand-checked.

## Scripts

- `npm run model-check`
- `npm run live-llm-capture`
- `npm run demo-walk` — DESIGN demo script against a running app (`DATA_MOCK=0`, `LLM_MOCK=0`)

## Stretch

- Printable lesson brief: `/lessons/[id]/brief`
- Student handout: `/lessons/[id]/handout`

## Later (optional)

- Teacher login through Supabase Auth
