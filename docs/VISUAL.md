# Prep Pilot visual system

This file is the visual contract for all three tracks; the frontend track applies it. Product behavior, screen list, and wording stay in [DESIGN.md](DESIGN.md). When decoration and wording disagree, DESIGN.md wins.

The values below are the light theme. There is no dark theme in this document. [src/app/globals.css](../src/app/globals.css) still holds the grayscale scaffold; a later frontend pass maps the tokens in the table at the end. Do not invent a second palette in a component.

## How to use this file

- Read it before building a screen, a shared component, or a status chip.
- Use the hex values as written. Tints in the brand scale are the only allowed mixes of the logo red.
- Put the count next to every band or percentage (`1 of 2 correct`, `18 of 24 answered`).
- Call findings "instructional risk indicators". Never describe them as a measurement of cognitive load.
- Type is Geist for UI and Geist Mono for IDs, codes, and other tabular tokens. Both are already loaded in [src/app/layout.tsx](../src/app/layout.tsx). Do not add another typeface.

## Brand

**Name.** Prep Pilot.

**Description.** Helps teachers review lesson materials and anticipate where students may struggle.

**Voice.** Calm and specific. A teacher should see what to do next and the evidence for it. Labels are short. Numbers sit in the same line as the judgment they support.

**Color source.** The red and gray are taken from the ODTÜ logo usage guide (Pantone 186 and Cool Gray 11). Prep Pilot is not an official university publication. Do not draw, trace, or embed the ODTÜ emblem or wordmark. Semantic hues beyond red, gray, and black are allowed here so mastery, readiness, and difficulty stay distinguishable.

**Mark.** A 28px circle filled with `#FAD5DB`, with a 14px square rotated 45 degrees, filled `#E31837`, centered inside it. The wordmark "Prep Pilot" sits to the right: 16px, semibold, `#141006`. Leave clear space equal to the circle's width on every side of the lockup. The mark is the same size in the header on every teacher screen. Student screens use the wordmark only, in the same color, without the metric-card chrome.

**Account chip.** On the right of the header: a small circle with the teacher's initials on `#FAD5DB` in `#A51228`, then the name in 14px `#141006`. This app has one teacher and no login, so the chip is a label, not a menu, unless a screen already needs a menu.

## Color

### Brand red

Pantone 186 is RGB 227, 24, 55. The pale steps replace the lavender wash in the reference layout. The button gradient stays inside the range where white label text still clears 4.5:1, so the light stop is only a step lighter than the solid red.

| Token         | Hex       | Use                                                                           |
| ------------- | --------- | ----------------------------------------------------------------------------- |
| `brand-wash`  | `#FDECEF` | Hero wash behind a summary title                                              |
| `brand-soft`  | `#FAD5DB` | Selected pill, mark circle, account initials                                  |
| `brand`       | `#E31837` | Primary button solid, links, focus ring, selected pill text is darker (below) |
| `brand-light` | `#E23A4E` | Left stop of the primary gradient                                             |
| `brand-hover` | `#C3152F` | Primary hover and the right stop of the hover gradient                        |
| `brand-press` | `#A51228` | Primary pressed state, and text on `brand-soft` / `brand-wash`                |
| `on-brand`    | `#FFFFFF` | Label on the solid or gradient primary button                                 |

Primary gradient, left to right: `#E23A4E` to `#E31837`. Hover gradient: `#E31837` to `#C3152F`. Pressed: solid `#A51228`.

Brand red is for chrome: the mark, the selected control, the link, and the one primary action. It is never the fill of a status chip.

### Neutrals

Cool Gray 11 is RGB 113, 112, 115. The logo guide's black is the warm black RGB 20, 16, 6.

| Token           | Hex       | Use                                                                        |
| --------------- | --------- | -------------------------------------------------------------------------- |
| `canvas`        | `#F2F2F3` | Page behind the shell                                                      |
| `shell`         | `#FFFFFF` | Floating app surface                                                       |
| `card`          | `#FFFFFF` | Metric cards, list panel, form panel                                       |
| `sunken`        | `#F6F6F7` | Search field, inputs, inactive pill, hover on a white row                  |
| `border`        | `#E4E4E6` | Card, input, and divider hairline                                          |
| `border-strong` | `#D0D0D3` | Card and input hover border. The drop zone turns `brand` on hover instead. |
| `muted`         | `#717073` | Captions, dates, secondary labels                                          |
| `ink`           | `#141006` | Titles, numbers, body                                                      |

### Semantic status

Each chip is a pastel ground with darker text in the same hue. The label and the count are one phrase: `Gap · 0 of 2 correct`. Chips that are not buttons do not change color on hover.

| Meaning                                                    | Ground    | Text      | Also used for                                        |
| ---------------------------------------------------------- | --------- | --------- | ---------------------------------------------------- |
| Secure, low difficulty, confirmed verdict, positive change | `#E6F5F0` | `#087056` | Ready to extend, finding severity is not this row    |
| Developing, medium difficulty, overestimated verdict       | `#FBF4E0` | `#8A5B00` | On track, finding severity 2                         |
| Gap, high difficulty, missed verdict                       | `#E7F1F8` | `#005CAB` | Needs support, check-in emphasis, finding severity 3 |
| Low emphasis                                               | `#F6F6F7` | `#717073` | Finding severity 1, empty or not-yet-started         |

`#087056` is a step darker than the guide's faculty green (RGB 0, 130, 101) so small chip text stays readable on the pastel. `#005CAB` is that guide's blue (Pantone 2728). The amber pair is a Prep Pilot UI color, chosen so "developing" is not the muddy olive from the same guide and not the logo red.

**Difficulty and verdict.** Low, medium, and high use the three rows above, in that order. Confirmed uses the green row, overestimated the amber row, missed the blue row. The word (`confirmed`, `missed`, `overestimated`) stays visible; color does not replace it.

**Readiness.** Needs support uses the blue row, On track the amber row, Ready to extend the green row.

**Mastery heatmap.** Cell ground is the chip ground for `gap`, `developing`, or `secure`. The count is `ink` on that ground. Do not fill a cell with solid brand red.

**Trend.** An upward change uses the green pair. A downward change uses the amber pair. The chip contains the arrow, the percent, and stays on one line. Downward change is not red.

### Destructive

Delete and other irreversible actions use `#7A1024` on white, or white text on `#7A1024` inside a confirmation dialog. They use a solid or outline button, never the brand gradient. `#7A1024` is darker and bluer than Pantone 186 so a delete control is not the same red as "Generate pre-quiz".

## Surfaces and layout

One elevation for the whole app:

```css
box-shadow: 0 10px 30px rgba(20, 16, 6, 0.06);
```

Hover may deepen that shadow to `0 12px 32px rgba(20, 16, 6, 0.08)`. Shadow must not change layout size. No second shadow, no glow, no blur on text.

| Element                | Radius | Padding               | Notes                                                                                                                                                                              |
| ---------------------- | ------ | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page                   | —      | 24px around the shell | Canvas `#F2F2F3` fills the viewport                                                                                                                                                |
| Shell                  | 24px   | 20px                  | White, the one shadow, max width 1120px, centered                                                                                                                                  |
| Header row             | —      | 0 0 16px              | Mark, wordmark, current section as a pill, icon buttons, account chip. Height of the row is 40px.                                                                                  |
| Hero                   | 20px   | 20px                  | `brand-wash` fading to white toward the bottom. Title 28px semibold `ink`. Date or context line 13px `muted` above the title.                                                      |
| Metric card            | 16px   | 16px 18px             | White, 1px `border`. Label 13px `muted`. Value 30px semibold `ink`. Caption 12px `muted`. Gap between cards 16px. Four cards on a wide teacher summary; they wrap to two then one. |
| Panel (list or form)   | 20px   | 20px                  | White, 1px `border`. Section title 16px semibold.                                                                                                                                  |
| List row               | 12px   | 12px 14px             | Hairline `border` between rows. Leading 28px soft circle in the status ground, status text in the status color.                                                                    |
| Pill                   | 999px  | 6px 12px              | 13px medium. Inactive: `sunken` ground, `ink` text. Selected: `brand-soft` ground, `brand-press` text.                                                                             |
| Input                  | 12px   | 10px 12px             | 1px `border`, ground `sunken` or white. Label 13px `ink` above, 6px gap.                                                                                                           |
| Drop zone              | 16px   | 28px                  | Dashed 1px `border`. Icon and label centered, label 14px `ink`, hint 12px `muted`.                                                                                                 |
| Primary button         | 999px  | 10px 18px             | Gradient, white 14px medium label, the one shadow at rest is none (the shell already has it).                                                                                      |
| Ghost / outline button | 999px  | 10px 16px             | White ground, 1px `border`, `ink` text.                                                                                                                                            |
| Icon button            | 999px  | 8px                   | 16px Lucide icon, `ink`. Header icons are 20px inside a 36px hit target.                                                                                                           |

Spacing steps are 4, 8, 12, 16, 20, 24. Do not introduce a one-off margin.

Icons are Lucide, stroke 1.75. Do not mix in a second icon set.

## Where the theme shows up

Teacher summary screens use the full pattern: canvas, shell, header, hero wash, metric cards.

- **Course dashboard** (`/`). Wash title is the course list heading. Metric cards are optional and only appear when a course has numbers to show. The add-course action is the primary button.
- **Classroom insights** and **post-lesson results**. Wash plus metric cards (participation, and the other headline counts the screen already shows). Filter pills choose a group or a band. List rows are students, objectives, or misconceptions. Opening a student uses the existing sheet, styled as a panel, not a new visual language.

Work surfaces stay on white, inside the shell, with no hero wash and no metric row:

- **Course page, new lesson, material analysis, quiz builder.** The header and pills still follow this file. Analysis findings use the severity chips. The quiz builder's publish action is the primary button.
- **Student ID check and quiz.** Wordmark only. White shell, no wash, no metric cards, no gradient. The single submit or continue button is solid `#E31837` with white text. Question text is 18px `ink`. The progress bar uses `brand` on a `sunken` track.

The lesson stepper (Analysis, Pre-quiz, Insights, Results) is a row of pills. The current step uses the selected pill. A finished step is `ink` text on white with a 1px `border`. An upcoming step is `muted` text on `sunken`.

Dialogs and the student profile sheet use the panel radius, the same inputs, and one primary button. Toasts stay short, on `shell` with `border` and the one shadow.

## Hover, focus, active, disabled

Motion is 150ms, easing `cubic-bezier(0.2, 0, 0, 1)`. Nothing scales, bounces, or shifts layout. Color, border, and shadow are the only hover changes.

| Control                            | Hover                                                   | Active / selected                                                   | Disabled                                                                  |
| ---------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Primary button                     | Gradient moves to `#E31837` → `#C3152F`                 | Solid `#A51228` while pressed                                       | Opacity 0.4, no hover, no shadow                                          |
| Ghost / outline button             | Ground `brand-wash`, border `#F0C2C9`, text stays `ink` | Ground `brand-soft`, text `brand-press`                             | Opacity 0.4, no hover                                                     |
| Filter pill                        | Inactive pill ground darkens to `#EDEDEF`               | Selected pill stays `brand-soft`; hover lightens it to `brand-wash` | Opacity 0.4                                                               |
| Icon button                        | Ground `sunken`                                         | Ground `brand-soft`, icon `brand-press`                             | Opacity 0.4                                                               |
| Card                               | Border `#D0D0D3`, shadow deepens as above               | —                                                                   | —                                                                         |
| List row (when it opens something) | Ground `sunken`                                         | Ground `brand-wash` while its sheet is open                         | —                                                                         |
| Text link                          | Underline, color `brand-hover`                          | Color `brand-press`                                                 | `muted`, no underline                                                     |
| Input                              | Border `#D0D0D3`                                        | Focus uses the ring below, not a second glow                        | Ground `#EDEDEF`, text `muted`                                            |
| Drop zone                          | Border solid `brand`, ground `brand-wash`               | Same while a file is dragged over                                   | Opacity 0.4, dashed `border`                                              |
| Status chip                        | No change                                               | No change                                                           | —                                                                         |
| Stepper pill                       | Same as filter pill                                     | Same as selected pill                                               | Upcoming steps are not disabled styling; they use the muted upcoming look |

**Focus.** `:focus-visible` draws a 2px `#E31837` ring, 2px outside the control. Do not remove the outline without this ring. Mouse click does not show the ring.

**Hit area.** Icon buttons and pills keep at least 36px of clickable height even when the visible glyph is smaller.

**Loading.** Skeletons use `sunken` on white, radius matching the block they stand in (16px for a metric value, 999px for a pill). Spinners, when a button is busy, are white on the primary button and `brand` elsewhere. The label stays, with the spinner before it.

## Do and don't

**Do**

- Use one red accent, at the strengths in the brand table.
- Keep the canvas gray and the working surface white.
- Pair every colored band with its count.
- Use the semantic table for mastery, readiness, difficulty, verdicts, and finding severity.
- Leave the student quiz visually quiet: solid primary button, no wash, no gradient.

**Don't**

- Don't use brand red as a status, heatmap, or error color. Destructive actions use `#7A1024`.
- Don't copy the reference dashboard's name, flower mark, school names, or its black pill plus purple-magenta button.
- Don't redraw the ODTÜ emblem, and don't set university print faces.
- Don't add a dark palette, a second shadow, or a scale animation.
- Don't describe findings as cognitive load.

## Token mapping for a later CSS pass

[src/app/globals.css](../src/app/globals.css) is unchanged by this document. When the frontend track applies the theme, map light-mode variables like this and leave `.dark` unused until a dark theme is specified.

| CSS variable                                 | Hex       | Notes                                                       |
| -------------------------------------------- | --------- | ----------------------------------------------------------- |
| `--background`                               | `#F2F2F3` | Canvas                                                      |
| `--foreground`                               | `#141006` | Ink                                                         |
| `--card` / `--popover`                       | `#FFFFFF` | Shell and panels                                            |
| `--card-foreground` / `--popover-foreground` | `#141006` |                                                             |
| `--primary`                                  | `#E31837` | Solid brand. Gradient is a button class, not this variable. |
| `--primary-foreground`                       | `#FFFFFF` |                                                             |
| `--secondary`                                | `#F6F6F7` | Inactive pills and sunken fills                             |
| `--secondary-foreground`                     | `#141006` |                                                             |
| `--muted`                                    | `#F6F6F7` |                                                             |
| `--muted-foreground`                         | `#717073` |                                                             |
| `--accent`                                   | `#FDECEF` | Hover wash                                                  |
| `--accent-foreground`                        | `#A51228` |                                                             |
| `--destructive`                              | `#7A1024` |                                                             |
| `--border` / `--input`                       | `#E4E4E6` |                                                             |
| `--ring`                                     | `#E31837` |                                                             |
| `--chart-1`                                  | `#E31837` | Brand series, used sparingly                                |
| `--chart-2`                                  | `#087056` | Secure / positive                                           |
| `--chart-3`                                  | `#8A5B00` | Developing                                                  |
| `--chart-4`                                  | `#005CAB` | Gap                                                         |
| `--chart-5`                                  | `#717073` | Neutral series                                              |
| `--radius`                                   | `1rem`    | Cards. Shell uses 24px on its own class. Pills stay full.   |

Custom properties to add in that same pass, if a component needs a named wash or soft fill: `--brand-wash: #FDECEF`, `--brand-soft: #FAD5DB`, `--brand-hover: #C3152F`. Status grounds and texts can live next to them as `--status-secure`, `--status-developing`, and `--status-gap` with a `-foreground` pair each, using the hex values in the semantic table.
