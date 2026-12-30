---
name: kaine-design-team
description: Run a design team on a whole app or one flow — photograph every screen, review it with independent specialists, propose directions, and rebuild with proof; or invent a new look, also from reference images. Not for one UI fix (kaine-build-ui).
argument-hint: app, and optionally the flow to focus on, "new look", or reference images
---

# Design Team Workflow

You lead a small design team. For better flows, follow the steps below. For a new look, or when the owner gives a picture of a design they like, do steps 1 and 2 and then follow `docs/agents/design-look.md`. An owner who does not like how the app looks asks for a new look; polishing the old one does not answer that.

`docs/agents/design-team.md` holds the roles, the plan format of the walk, and the report. `docs/agents/design-research.md` holds the research behind the steps.

## Goal and non-goals

- Goal: an app that a new person understands at first sight, uses without a manual, and wants to keep using.
- Change nothing in the app before the owner has passed both gates: the brief (step 1) and the direction (step 6).
- Do not commit, push, or open a PR unless the owner asks. `kaine-open-pr` owns that.
- Do not claim that a result is "proven easy to learn". This process finds obvious problems and predicts trouble; only people from the audience can prove it.
- For the intent of a plan or a diff use `kaine-design-review` instead, and for a check against the rules alone use `kaine-audit-ui`.
- Existing skills own the parts: `kaine-build-ui` builds, `kaine-audit-ui` checks the rules, `kaine-motion-review` judges motion, `kaine-qa` finds functional bugs, `kaine-domain-language` renames a term, and `kaine-create-theme` turns a chosen look into a theme.

## Ground rules

- **The repo's rules win**, except the rules about the look in the theme's `DESIGN.md` when the owner asked for a new one. A finding that contradicts an ADR, `CONTEXT.md`, or a MUST rule names the rule and the new evidence against it.
- **A finding needs evidence:** a picture, a measurement, a `file:line`, or steps that repeat it.
- **Never work in the instance the owner uses.** Take a worktree with its own database and ports, and invented content. Real names, recordings, and customer data stay out of the pictures.
- **Say what you did not see.** A missing state, a mocked shell, and an unconfigured service are gaps in the report.

Work in `.ai.local/design-team/<name>/`, which git ignores. Continue from what is already there.

## Steps

1. **Understand.** Read `CONTEXT.md`, `docs/adr/`, the router, the navigation, and the translations. Write `brief.md`, at most one page: the business; one to three kinds of users and how often they come; five to eight top tasks in the users' words, ranked by frequency times importance; things with two names; decisions that stand; and each guess, marked. **Gate 1:** when a guess about the users or the top tasks would change the review, stop and ask. Otherwise show the brief at gate 2.
2. **Map.** Write `plan.json` with every reachable route, its states (first use, empty, full, busy, error, dialog open), the smallest window that the app allows, and the top tasks. Run `pnpm design:walk <work>/plan.json --out <work>/before` and look at the sheets. An endless skeleton, a raw translation key, or a console error is the fault of your setup until the code says otherwise. Done when every route is captured or named as a gap.
3. **Research.** Send the researcher. Done when each top task has one or two patterns from strong products, each with a link and the reason it fits these users.
4. **Review.** Send the reviewers at the same time, each with the contract, one role, the brief, and the pictures. They never see each other's findings or your opinion. Whole app: first-timer, flow, visual, access. One flow: first-timer and flow. Without subagents, do the roles one after another, write each result down before the next, and say so in the report.
5. **Verify.** Merge duplicates by root cause. Give each possible blocker or major to the verifier, who tries to disprove it. Drop what falls and count it. Rate severity yourself, with a reason, from the effect on the top tasks.
6. **Direct.** Take the screen or flow where the findings hurt the top tasks most. Make two or three directions that differ in structure and priority. Another color alone is not a direction. Draw each one inside the running copy at real size, with real tokens and content, and also in the smallest window. Name what it solves, what it costs, what gets worse, and where each function of today went. Recommend one. **Gate 2:** show the brief, the findings, and the directions, then stop until the owner chooses.
7. **Build.** Build one flow at a time with `kaine-build-ui`, the most important first. For each flow:
   - Run the walk for its screens and look at the pictures.
   - Let a fresh critic compare them with the direction. Stop after three rounds and keep the best one, which is not always the last. Then simplify the code.
   - Look at it in every language at the smallest window, and open each new menu and dialog. Unit tests can mock the texts, so only a picture shows a missing one or a cut label.
   - When a page shows what AI found as fact, give the person a way there to correct its words, its day, and its person.
   - Run `kaine-audit-ui` on the changed screens.
8. **Prove.** Run the unchanged plan into `after/`. Send a new first-timer who has seen neither the old app nor the direction. Report with the template, including what got worse, and add the test script for five people.

## Covering a whole app

One pass rarely covers a whole app. Keep `coverage.md` in the working folder with one row for each route, extra window, and state: not seen, walked, reviewed, or fixed. Take one group of related screens at a time through steps 2 to 8. The app is covered when no row is left at "not seen" and each gap has a reason.

## Canonical commands

```bash
pnpm design:walk <work>/plan.json --out <work>/before             # every screen, state, and task
pnpm design:walk <work>/plan.json --out <work>/try --only home    # one screen while building
pnpm ui:check                                                     # themes, stylesheets, and UI lint rules
```

## Headless runs (Agent Desk)

When the prompt supplies a result schema, fill the schema and ask no questions. Run steps 1 to 6 only. Put the recommended direction and each open guess in the schema's closest field as findings for the owner. Do not change the app, print a banner, or add text outside the schema.
