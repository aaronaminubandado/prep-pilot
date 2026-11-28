# Frontend tasks

Owner: the frontend person. Details for every item are in [DESIGN.md](DESIGN.md). Tick items off here; the backend person does not edit this file.

## Before splitting (together)

- [ ] Read `src/lib/schemas.ts` against the nine screens and agree it with the backend person

## Foundation (hour 1-2)

- [ ] `fixtures/views/`: one JSON file per screen, named as in the query function table, passing `npm test`
- [ ] App shell: header, page width, toasts in the root layout
- [ ] Lesson workspace layout with the four-step stepper (Analysis, Pre-quiz, Insights, Results)

## Analytics (due hour 8)

- [ ] `src/lib/analytics.ts` with every threshold as a named constant
- [ ] Mastery, readiness groups, gap groups, participation
- [ ] Both check-in lists (before and after the lesson)
- [ ] Predicted difficulty, actual difficulty, verdict
- [ ] Weak prerequisites, pre/post change
- [ ] Misconceptions and "not yet learned"
- [ ] Class statistics for the LLM, with no student names or ids
- [ ] Vitest tests covering the cases listed under Testing

## Teacher screens

- [ ] Screen 1: course dashboard with the add-course dialog
- [ ] Screen 2: course page with the lesson list and roster panel
- [ ] Screen 3: new lesson form with upload progress
- [ ] Screen 4: material analysis with Accept / Dismiss, "Draft this" and prerequisite tick boxes
- [ ] Screen 5: quiz builder for `pre` and `post`, with edit, delete, publish, send, copy link and the submission list

## Student screens

- [ ] Screen 8: student ID check
- [ ] Screen 9: quiz with "I don't know", one attempt, and feedback after submitting

## Dashboards

- [ ] Screen 6: classroom insights, including the student profile drawer and Refresh for stale recommendations
- [ ] Screen 7: post-lesson results

## Integration (from hour 8, with the backend person)

- [ ] Each screen works with `DATA_MOCK` off, in demo order
- [ ] Full demo script at hour 16
- [ ] Full demo script at hour 22

## Stretch, in order

- [ ] Review guide panel on screen 4
- [ ] Group exercises on screen 6
- [ ] Printable one-page lesson brief
- [ ] Student handout version of the review guide
