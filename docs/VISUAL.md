# Prep Pilot visual system

This file is the visual contract for all three tracks; the frontend track applies it through [src/app/globals.css](../src/app/globals.css). Product behavior, screen list, and wording stay in [DESIGN.md](DESIGN.md). When decoration and wording disagree, DESIGN.md wins.

The values below reflect the shipped light theme. There is no dark theme in this document. Do not invent a second palette in a component.

## How to use this file

- Read it before building a screen, a shared component, or a status chip.
- Use the CSS tokens and classes defined in [src/app/globals.css](../src/app/globals.css) (`btn-primary`, `btn-secondary`, `panel`, `metric-card`, `filter-pill`, `step-tab`, `list-row`, `choice`, `drop-zone`).
- Put the count next to every band or percentage (`1 of 2 correct`, `18 of 24 answered`).
- Call findings "instructional risk indicators". Never describe them as a measurement of cognitive load.
- Type is Geist (`--font-geist-sans`) for UI and Geist Mono (`--font-geist-mono`) for IDs, codes, and tabular tokens. Both are loaded in [src/app/layout.tsx](../src/app/layout.tsx). Do not add another typeface.

## Brand

**Name.** Prep Pilot.

**Description.** Helps teachers review lesson materials and anticipate where students may struggle.

**Voice.** Calm and specific. A teacher should see what to do next and the evidence for it. Labels are short. Numbers sit in the same line as the judgment they support.

**Mark.** A `28px` (`size-7`) rounded-lg primary blue tile (`#1f5fd1`) with a `10px` (`size-2.5`) rotated 45-degree amber diamond (`#ffc94d`) centered inside it. The wordmark "Prep Pilot" sits to the right in `15px` semibold: white on the navy teacher top bar, `#0f1b2d` on the quiet student header.

**Account chip.** On the right of the navy top bar: the teacher label (`#a9b9d0`) followed by a `32px` circle filled `#17375f` with white initials (`T`). The app has one teacher and no login, so the chip is a static label.

## Color

### Brand and chrome

| Token         | Hex       | Use                                                       |
| ------------- | --------- | --------------------------------------------------------- |
| `navy`        | `#0b2545` | Top bar background (`topbar`)                             |
| `navy-soft`   | `#17375f` | Active top-bar nav link, account initials circle          |
| `navy-muted`  | `#a9b9d0` | Inactive top-bar links, account label                     |
| `primary`     | `#1f5fd1` | Primary buttons, focus ring, selected choice, brand tile  |
| `brand-hover` | `#1a52b8` | Primary button hover, link hover                          |
| `brand-press` | `#17479e` | Primary button pressed, selected pill/step text           |
| `brand-soft`  | `#dfe9fb` | Selected filter pill, done step-index fill                |
| `brand-wash`  | `#f2f6fe` | Drop zone hover/active wash, active readiness filter wash |
| `accent`      | `#eaf1fd` | Selected list row and selected choice fill                |
| `highlight`   | `#ffc94d` | Brand diamond accent only                                 |

Brand blue is for chrome and primary actions. It is never the fill of a mastery/risk status chip unless paired with the `info` semantic role.

### Neutrals

| Token           | Hex       | Use                                                    |
| --------------- | --------- | ------------------------------------------------------ |
| `background`    | `#f3f5f9` | Canvas behind white panels                             |
| `card`          | `#ffffff` | Panels, metric cards, dialogs, student header, topband |
| `sunken`        | `#f6f8fb` | Table header, drop zone, empty state, subtle row hover |
| `secondary`     | `#edf0f5` | Inactive badges, secondary fills, quiet hover          |
| `border`        | `#e1e6ee` | Card, table, and divider hairline                      |
| `border-strong` | `#c3cddb` | Interactive borders, secondary button edge, inputs     |
| `muted`         | `#5b6779` | Captions, hints, secondary labels                      |
| `foreground`    | `#0f1b2d` | Primary titles, numbers, body copy                     |

### Semantic status

Each status chip (`StatusChip`) combines a pastel ground, a solid indicator dot, darker readable text in the same hue, and a tabular count (`Gap · 0 of 2 correct`).

| Role / Meaning                                                     | Ground    | Text      | Solid     |
| ------------------------------------------------------------------ | --------- | --------- | --------- |
| `secure` — Secure, low difficulty, confirmed verdict, complete     | `#e4f4eb` | `#0a6b43` | `#17935f` |
| `developing` — Developing, medium difficulty, overestimated, sev 2 | `#fdf0d3` | `#855400` | `#d99a1c` |
| `gap` — Gap, high difficulty, missed verdict, needs support, sev 3 | `#fde7e6` | `#b3261e` | `#d9463d` |
| `low` — Low emphasis, severity 1, draft/closed, not yet learned    | `#edf0f5` | `#5b6779` | `#9aa6b8` |
| `info` — Participation, informational badges, active status        | `#e3edfc` | `#17479e` | `#1f5fd1` |

**Mastery heatmap.** Cell ground uses the `secure`, `developing`, or `gap` ground and text tokens (`1 of 2`), never solid fills.

**Charts (Recharts).** Chart series use `--chart-1` (`#1f5fd1`), `--chart-2` (`#17935f`), `--chart-3` (`#d99a1c`), `--chart-4` (`#d9463d`), and `--chart-5` (`#9aa6b8`).

### Destructive

Destructive actions (deleting draft questions) use `--destructive` (`#b3261e`).

## Surfaces and layout

Two elevation tokens:

- `--elev-card`: `0 1px 2px rgba(15, 27, 45, 0.05)`
- `--elev-raised`: `0 12px 32px rgba(15, 27, 45, 0.14)`

- **Container:** `max-w-[1200px]` for teacher views, `max-w-[680px]` for student quiz screens.
- **Top bar:** `56px` (`h-14`) navy chrome (`#0b2545`), omitted in print (`print:hidden`) and replaced by a white `56px` wordmark bar on student screens.
- **Header band:** Full-width white band (`border-b`) holding breadcrumbs, page title (`page-title`, `24px` semibold), optional status chip, primary actions, and on lesson workspace pages the **5-step lesson stepper** (`1 Analysis`, `2 Pre-quiz`, `3 Insights`, `4 Post-quiz`, `5 Results`).
- **Panels & metric cards:** `rounded-xl`, `1px` `--border`, `--elev-card`. Metric cards lay out in `.metric-grid` (`2` columns on mobile, `4` on desktop).

## Interaction and accessibility

- Motion is `150ms` with `cubic-bezier(0.2, 0, 0, 1)` (`--ease-ui`), honoring `prefers-reduced-motion: reduce`.
- `:focus-visible` draws a `2px` `--ring` outline (`2px` offset); white outline inside `.topbar`.
- Stepper tabs highlight the active step with a `2px` bottom `--primary` border and solid `--primary` index pill; horizontally scrollable on narrow viewports with a subtle right-edge fade cue.
- Student quiz choices (`A–D`) sit in a grouped list above a visually separated `"I don't know"` option (`border-dashed` + `bg-sunken` at rest).

## Token summary (`src/app/globals.css`)

| CSS variable                  | Value     |
| ----------------------------- | --------- |
| `--background`                | `#f3f5f9` |
| `--foreground`                | `#0f1b2d` |
| `--card` / `--popover`        | `#ffffff` |
| `--sunken`                    | `#f6f8fb` |
| `--secondary` / `--muted`     | `#edf0f5` |
| `--muted-foreground`          | `#5b6779` |
| `--border`                    | `#e1e6ee` |
| `--border-strong` / `--input` | `#c3cddb` |
| `--navy`                      | `#0b2545` |
| `--navy-soft`                 | `#17375f` |
| `--navy-muted`                | `#a9b9d0` |
| `--primary` / `--ring`        | `#1f5fd1` |
| `--primary-foreground`        | `#ffffff` |
| `--highlight`                 | `#ffc94d` |
| `--accent`                    | `#eaf1fd` |
| `--accent-foreground`         | `#17479e` |
| `--destructive`               | `#b3261e` |
| `--radius`                    | `0.5rem`  |
