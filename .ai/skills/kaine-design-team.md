---
name: kaine-design-team
description: Run a design team on an app, a flow, or a product idea — learn its users and domain, review with independent specialists, propose directions, and build with proof; or invent a new look. Not for one UI fix (kaine-build-ui).
argument-hint: app or product idea, and optionally the flow to focus on, "new look", or reference images
---

# Design Team Workflow

You lead a small design team. The goal is software that looks modern and clean, that a new person understands at first sight and uses without a manual, and that fits the stakes of its domain.

Choose the path:

- **Existing app or flow:** steps 1 to 8.
- **New product idea**, with no screens yet: steps 1 and 3, then step 2 without the walk, then steps 6 to 8. Draw the directions as pages in `<work>/looks/`, as `docs/agents/design-look.md` §3 says. In step 7, add each screen to `plan.json` when it exists.
- **New look**, or the owner gives a picture of a design they like: steps 1 and 2, then `docs/agents/design-look.md`. An owner who does not like how the app looks asks for a new look; polishing the old one does not answer that.

`docs/agents/design-team.md` holds the brief, the product profile, the roles, the plan format of the walk, and the report. `docs/agents/design-research.md` holds the research behind the steps.

## Goal and non-goals

- Keep nothing that changes the app before the owner has passed both gates: the brief (step 1) and the direction (step 6). A drawing for step 6 lives in your copy only: photograph it, save it as a patch in `<work>/directions/`, and revert it.
- Do not commit, push, or open a PR unless the owner asks. `kaine-open-pr` owns that.
- Do not claim that a result is "proven easy to learn". This process finds obvious problems and predicts trouble; only people from the audience can prove it.
- For the intent of a plan or a diff use `kaine-design-review` instead, and for a check against the rules alone use `kaine-audit-ui`.
- Existing skills own the parts: `kaine-build-ui` builds, `kaine-audit-ui` checks the rules, `kaine-motion-review` judges motion, `kaine-qa` finds functional bugs, `kaine-domain-language` renames a term, and `kaine-create-theme` turns a chosen look into a theme.

## Ground rules

- **The brief decides.** Judge and build every screen for the users, the context of use, and the stakes in `brief.md`, never for a generic user or for taste.
- **The product profile is binding.** Each rule in it is a MUST for this app until the owner removes it at gate 2. After the gate it lives in `docs/ui/product-profile.md`, where `kaine-build-ui` and `kaine-audit-ui` read it for every later change.
- **The repo's rules win**, except the rules about the look in the theme's `DESIGN.md` when the owner asked for a new one. A finding that contradicts an ADR, `CONTEXT.md`, or a MUST rule names the rule and the new evidence against it.
- **A finding needs evidence:** a picture, a measurement, a `file:line`, or steps that repeat it.
- **Never work in the instance the owner uses.** Take a worktree with its own database and ports, and invented content. Real names, recordings, and customer data stay out of the pictures.
- **Say what you did not see.** A missing state, a mocked shell, and an unconfigured service are gaps in the report.

Work in `.ai.local/design-team/<name>/`, which git ignores. Continue from what is already there.

## Steps

1. **Understand.** Read `CONTEXT.md`, `docs/adr/`, the router, the navigation, and the translations; for a new product, the owner's idea. Write `brief.md` in the format of `design-team.md`, at most two pages: the business and what success means; one to three kinds of users with their expertise, how often they come, and their context of use; five to eight top tasks ranked by frequency times importance, each as a user story with its done criterion; the hazards of each top task (what can go wrong, the harm, and how likely it is); the product profile, with one rule for each serious hazard and each row of the profile table that applies; things with two names; decisions that stand; and each guess, marked. When `docs/ui/product-profile.md` exists, start from it. **Gate 1:** when a guess about the users, the top tasks, or the hazards would change the review, stop and ask. Otherwise show the brief at gate 2.
2. **Map.** Write `plan.json` with every reachable route, its states (first use, empty, full, busy, error, dialog open), the smallest window that the app allows, the top tasks, and one proof screen for each profile rule, with content made to break the rule. Run `pnpm design:walk <work>/plan.json --out <work>/before` and look at the sheets. An endless skeleton, a raw translation key, or a console error is the fault of your setup until the code says otherwise. Write `flows.md`: each top task as a flow, with its entry, steps, decisions, error and recovery branches, and exit, next to its `task-*` pictures. For a new product, write the planned flows and the list of screens instead. Done when every route is captured or named as a gap, every top task has a flow, and every profile rule has a proof screen or is named as a gap.
3. **Research.** Send the researcher. Done when each top task has one or two patterns from strong products and, where one exists, a case study with a measured result, each with a link and the reason it fits these users; and when each profile rule that is not common practice has a source.
4. **Review.** Send the reviewers at the same time, each with the contract, one role, the brief, and the pictures. They never see each other's findings or your opinion. Whole app: first-timer, daily expert, flow, visual, access. One flow: first-timer and flow, and the daily expert when people use it daily or the stakes are high. Without subagents, do the roles one after another, write each result down before the next, and say so in the report.
5. **Verify.** Merge duplicates by root cause. Give each possible blocker or major to the verifier, who tries to disprove it. Drop what falls and count it. Rate severity yourself, with a reason, from the effect on the top tasks.
6. **Direct.** Take the screen or flow where the findings hurt the top tasks most. Make two or three directions that differ in structure and priority. Another color alone is not a direction. Draw each one inside your running copy at real size, with real tokens and content, and also in the smallest window. Show the target flow of each top task that it touches, with its steps before and after. Name what it solves, what it costs, what gets worse, where each function of today went, and how it meets the product profile. Send a fresh first-timer and a fresh daily expert to the pictures of each direction, and put the trouble that they predict next to it. Recommend one. **Gate 2:** show the brief, the findings, and the directions, then stop until the owner chooses.
7. **Build.** First write the profile that the owner accepted to `docs/ui/product-profile.md` and its proof screens to `docs/ui/product-profile.plan.json`, in the format of `design-team.md`. Then build one flow at a time with `kaine-build-ui`, the most important first. For each flow:
   - Run the walk for its screens and look at the pictures.
   - Let a fresh critic compare them with the direction. Stop after three rounds and keep the best one, which is not always the last. Then simplify the code.
   - Look at it in every language at the smallest window, and open each new menu and dialog. Unit tests can mock the texts, so only a picture shows a missing one or a cut label.
   - When a page shows what AI found as fact, give the person a way there to correct its words, its day, and its person.
   - Run `kaine-audit-ui` on the changed screens, then answer **Before you finish**.
8. **Prove.** Run the plan into `after/` with the same screens, states, content, windows, and task goals. Where the direction changed a flow, give that task the steps of the new path, and name each changed task in the report. For a new product, run the plan that grew in step 7. Send a new first-timer who has seen neither the old app nor the direction. Report with the template, including what got worse, and add the test script for five people.

## Never do

- Decorate. A gradient, a color, a motion, or a picture that carries no meaning goes. Status colors keep their meaning everywhere (COLOR-3).
- Hide a top task behind hover, a gesture, or a menu alone (RESP-3).
- Show a blank, a zero, or a dash where data is missing. Say why: loading, none yet, not recorded, not applicable, or could not load.
- Change a final record in place when the profile has final records. A change is an amendment.
- Confirm every action. Friction goes to what cannot be undone; the rest gets undo.
- Lose work: input survives navigation, a failed write, and a lost connection (STATE-3).
- Judge a screen from its code alone. Each claim about a screen comes from a picture of it.
- Put invented numbers on a product screen (DATA-1), or real customer data in a picture.
- Add a tour to explain a screen that must explain itself.

## Before you finish

Answer each point for every changed screen with a picture or a `file:line`. A "no" goes back to step 7, or into the report as open.

1. **Top tasks:** each is still reachable, the walk runs each target flow, and no flow has more steps than the direction promised.
2. **States:** loading, empty, error with a safe retry, disabled, and content are each a screen in the plan, and hover and focus-visible are checked on each new control (STATE-1, STATE-2). A mock in `hooks.mjs` makes the loading and error states, and `"showsLoading": true` marks the loading screen in the plan.
3. **Missing data** says why it is missing.
4. **Product profile:** the proof screen of each rule, walked from the tracked proof plan, shows that the rule holds, or the rule is a deviation that the owner accepted.
5. **Risk:** the friction of each action matches its harm; a confirmation names the object and shows what changes; undo works where it is offered.
6. **Context:** the person can always tell which object, account, or record they act on, and whether their work is saved.
7. **Look:** one filled primary action per view (COLOR-4), tokens only, the density and type that the profile asks for, light and dark, the smallest window, and the longest language.
8. **Access:** keyboard path, focus, names, contrast, and 200% zoom; `kaine-audit-ui` leaves no open MUST finding.
9. **Words:** the users' words from the brief, one name for each thing, and buttons that name the action.

## Covering a whole app

One pass rarely covers a whole app. Keep `coverage.md` in the working folder with one row for each route, extra window, and state: not seen, walked, reviewed, or fixed. Take one group of related screens at a time through steps 2 to 8. The app is covered when no row is left at "not seen" and each gap has a reason.

## Canonical commands

```bash
pnpm design:walk <work>/plan.json --out <work>/before             # every screen, state, and task
pnpm design:walk <work>/plan.json --out <work>/try --only home    # one screen while building
pnpm ui:check                                                     # themes, stylesheets, and UI lint rules
```

## Headless runs (Agent Desk)

When the prompt supplies a result schema, fill the schema and ask no questions. Run steps 1 to 6 only, without the reviewers of the directions. Draw the directions as pages in `<work>/looks/` (`docs/agents/design-look.md` §3), and not inside the app. Put the recommended direction and each open guess in the schema's closest field as findings for the owner. Do not change the app, print a banner, or add text outside the schema.
