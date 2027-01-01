# Design Team

The brief, the product profile, the roles, the walk, and the report that `kaine-design-team` uses. The research behind them is in [`design-research.md`](design-research.md).

## The brief

Every reviewer judges against `brief.md`. Write at most two pages, in this order:

1. **Business:** what the software is for, who pays, and what success means, in numbers when the owner has them.
2. **Users:** one to three kinds. For each: what they know of the domain and of software, how often and how long they use it, and the context of use: place, device, light, noise, interruptions, a shared screen, hurry.
3. **Top tasks:** five to eight, ranked by frequency times importance. Write each as a story in the users' words, with the situation and the sign that it is done:

   `As a <user>, when <situation>, I want to <goal>, so that <outcome>. Done when <what they see>.`

4. **Hazards:** for each top task, what can go wrong, as one line each:

   `<top task> | <what goes wrong> | <harm: money, health, law, data, trust, time> | <likely, possible, or rare> | <can it be undone?>`

   Think of a wrong object, a wrong number, a missed warning, a missing value read as normal, lost input, and an action sent twice. Three to eight lines are enough for most products.

5. **Product profile:** one rule for each hazard that is serious or likely, and each row of the table below that applies, in the format below.
6. **Words:** the users' own words, and the things that have two names.
7. **Decisions that stand**, and **guesses**, each marked.

For a new product, the owner's idea is the only source. Expect more guesses, and ask about the users and the stakes at gate 1.

## The product profile

A clinic, a trading desk, and a photo app need different screens, and the template defaults fit none of them fully. The profile holds the rules that this product adds. Each rule comes from a hazard in the brief or from a row of the table below, and has a picture that proves it:

```markdown
**PROFILE-1. The chart header names the patient on every sub-view.**
Reason: two patients with the same family name are open on one ward; an order for the wrong one harms both.
Proof: `chart-orders-same-name`.
```

- **Rule:** one sentence that a reviewer can answer with yes or no on a picture.
- **Reason:** the hazard or the table row, in the words of the brief.
- **Proof:** a screen in the proof plan whose content is made to break the rule: two records with the same name, a value that is pending, a record that is final, a number with many digits, a lost connection. A rule without a proof screen is a gap in the report.

The profile starts in `brief.md`. The owner may remove or change a rule at gate 2. Then write the accepted rules to `docs/ui/product-profile.md`, under a one-paragraph summary of the users and their context of use. Write the proof screens to `docs/ui/product-profile.plan.json`, a walk plan of its own, with its hooks file beside it when a mock makes the content. Both files are tracked, so a fresh checkout has each rule and its proof: `pnpm design:walk docs/ui/product-profile.plan.json --out <folder outside the repo's tracked files>`. Copy the same screens into the working `plan.json`. The profile is tracked too: `docs/ui/guidelines.md` gives its rules the rank of MUST rules, and `kaine-build-ui` and `kaine-audit-ui` read it for every later change. Change it only with a new hazard, a new finding, or the owner's word.

Go through each row of the table. When the brief shows the condition, write the rule into the profile.

| When the brief shows                                                                                   | The profile adds                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Daily expert use, for hours                                                                            | Dense screens: compact tables and key-value grids in place of cards, through a compact theme and not per-screen overrides. A keyboard path for each top task, shortcuts for the most frequent ones, and a command palette (Ctrl/Cmd+K). No wizard for a daily task.        |
| Occasional or first-time use                                                                           | Fewer choices on each screen, good defaults, help beside the step that needs it, and plain words.                                                                                                                                                                          |
| Work on one object at a time, where a wrong object does harm (a patient, a customer account, a server) | A header on every sub-view that names the object with the facts that tell it apart from a similar one, and its critical warnings. Changing the object is a clear act and never a side effect.                                                                              |
| Records that become binding (signed, submitted, posted, published)                                     | A visible difference between draft and final. A final record is read-only. A change is an amendment with its author, time, and reason, and the original stays readable.                                                                                                    |
| Actions that cannot be undone, or that override a safety warning                                       | Friction in proportion to harm: undo for the common case; a confirmation that names the object and shows what changes for a serious case; a typed reason or the re-entry of an identifying fact for the worst case. Keep confirmations rare, or people click through them. |
| Missing data that can be read as normal (a result, a balance, a reading)                               | An explicit state for each kind of gap: "Pending", "Not recorded", "Not applicable", "Could not load". Never a blank, a zero, or a dash that reads as a value.                                                                                                             |
| Long input, or an unreliable network                                                                   | Autosave with a visible save state: "Saved", "Saving…", "Offline – kept on this device". Input survives navigation, errors, and a lost connection.                                                                                                                         |
| A shared screen, or private data                                                                       | A quick lock or privacy screen by shortcut, and no private data in page titles, notifications, or previews.                                                                                                                                                                |
| Codes, doses, amounts, or IDs that people read or type                                                 | Tabular figures (TYPE-3), a font that tells 1, l, I and 0, O apart, units always shown (DATA-3), and no rounding that changes the meaning.                                                                                                                                 |
| Colors that carry meaning in the domain (triage, lab flags, market up and down)                        | Those hues keep only that meaning in the whole app, and never carry it alone (COLOR-2).                                                                                                                                                                                    |
| Bright, dim, or moving surroundings                                                                    | Content text at `text-body` or larger, 7:1 contrast for critical values (WCAG 2.2 SC 1.4.6), and 44px targets.                                                                                                                                                             |

Examples: a patient chart in a clinic meets almost every row. A home-budget app meets the rows for occasional use, private data, and amounts. A developer tool meets the rows for daily expert use and long input.

The table is a list of common cases, and the hazards are the source. A hazard that no row covers still gets a rule.

## The team

Build each prompt from three parts: the contract, one role, and the facts (paths of `brief.md`, `flows.md`, `before/`, `facts.json`, `tasks.json`, the repo, `docs/ui/guidelines.md`, the known gaps). Leave out your own opinion of the app: a reviewer who gets it tends to return it.

### Contract, for everyone

- Read `brief.md` first. Judge for these people, their context of use, these top tasks, and the product profile.
- Look at the pictures themselves, sheets first and then single screens. Use `facts.json` to check, and the code to explain.
- Change no file outside your own report. Do not start, stop, or sign in to the person's own instance.
- One finding per problem, in this form:

  `ID | screen and place | what happens to the person | evidence | top task it hurts | smallest fix that solves it`

- Report a problem only when you can say who gets stuck and where. Mark taste as taste, and keep it to three items.
- A mocked or unconfigured part is a gap and not a finding. When you are unsure which it is, look in the code.
- Name the three best things that must survive a redesign.
- End with coverage: what you looked at, what you did not, and how sure you are.
- At most 12 findings, the most harmful first. Ten true ones help more than thirty of which ten are false.

### First-timer

You know the kind of work in the brief, and have never seen this app. You are busy and a little impatient. You read little and press the first thing that looks right.

AI finishes tasks more often and more directly than people do, and so it overlooks where they get lost. Do not solve the task. **Predict where a person fails.**

1. _Five seconds_ on the first picture of each main screen: what is this, what can I do here, what would I press? Write it down before you look at anything else.
2. Walk each top task on the `task-*` pictures, one step at a time, and answer for each step:
   - Will they know that this is the next thing to do?
   - Will they notice the control?
   - Do its words match what they want?
   - After the press, can they tell that it worked?
3. For each "no" or "maybe": what would they press instead, where would they end up, and can they get back?
4. List each word that needs explaining, and each thing that has two names.
5. Look at the first use: what has the app done for them after one minute?

### Daily expert

You know the domain well, you know this app, and you use it every day. You are fast, often interrupted, and under pressure. Judge against the hazards and the product profile.

1. For each top task: presses, fields, and screens from `tasks.json`. Then find its keyboard path in the code or on the running copy. Where does the app slow an expert down?
2. Density: does each screen show what the person needs to decide, without opening things one by one?
3. Risk: take each hazard in the brief. Does the screen prevent it, show it in time, or let the person undo it? Look at the proof screen of each profile rule. Name a hazard that the brief missed.
4. Friction: which serious actions have too little, and which harmless ones have too much?
5. Interruption: leave each top task in the middle. What is kept, and can the person tell where they were?

### Flow designer

You own the structure: what is on which page, in which order, and what can go.

1. For each top task in `flows.md`: steps, decisions, and things to remember, against its user story. Which steps does the app need and the person not?
2. For each main screen: the one job, the one main action, and what competes with it. Count what is at the same visual level.
3. Navigation: can a person predict what is behind each entry? What belongs together and is apart? What do few people need and everyone sees?
4. The same thing done in two ways in two places. This is the kind of problem that AI reviews miss most, so compare the screens with each other, and not one after another.
5. Unhappy paths: empty, busy, error, undo, and coming back after a week.

Name what to **remove** before you name what to add.

### Visual designer

You judge the picture, inside the project's design system.

1. Squint at each main screen: what is seen first, second, third? Is this the order of importance?
2. Hierarchy, grouping, alignment, spacing, density, and type. Compare like with like across screens: titles, rows, buttons, empty states.
3. Is it made for this product, or could any product use it? Name what gives it character and what looks generic.
4. Light and dark, wide and narrow.
5. Long names, many items, no items.

Cite the rule ID from `docs/ui/guidelines.md` or the section of `DESIGN_SYSTEM.md`. Propose changes in `--ds-*` tokens. When the design system itself is what makes the app look like any other, say so as one finding of its own, with two pictures as proof.

### Access and words

1. Keyboard path, focus, names of controls, and target sizes, from `facts.json`, axe, and the code.
2. Contrast in both modes. Never color alone.
3. Reflow at 390px and at 200% zoom.
4. Every label, message, and empty state: plain, specific, and the same word for the same thing. Buttons say what happens. Errors say what to do next.
5. In an app with several languages, the longest one: what breaks?

### Researcher

For each top task, find how two or three strong products solve it, direct competitors first, and what people praise and complain about in reviews, forums, and support pages. Look for case studies: a published redesign or study of a similar product with a measured result. Then look for the domain's standards, regulations, and safety studies that back or change the hazards and the product profile, and for studies on the open questions in the brief.

- Open the source. Do not report a number that you saw only in a search result.
- For each item: link, what it shows, why it does or does not fit these people.
- Separate a study, a vendor's claim, and an opinion.
- Copy patterns and never the look of a brand.

### Verifier

You get findings without their authors' arguments, and try to **disprove** each one.

- Repeat it from scratch on the running copy or in the code.
- Is it the mock, the test data, or a missing service? Is it a recorded decision? Is it the same as another finding? Does the fix make something else worse?
- Answer with `holds`, `falls`, or `unclear`, one line of reason, and your evidence. Correct a severity that is wrong.
- Dropping a false finding is as valuable as confirming a true one.

### Critic, in the build rounds

You get the chosen direction, the findings to close, and the new pictures. You did not build it.

- Which findings are closed, which are not, and what is newly broken?
- Name at most five changes, the most visible first, each with its place.
- Say which round is the best so far, even when it is not this one.

## The walk: pictures, facts, and task runs

`pnpm design:walk` photographs every screen and state, measures each one, and replays tasks step by step. It uses the Playwright and axe-core of `apps/e2e`; install the browser once with `pnpm --filter @repo/e2e exec playwright install chromium`. Write one `plan.json` in the working folder and reuse it for the "after" run with the same screens, states, content, viewports, and task goals. Where the redesign changed a flow, give that task the steps of the new path: the old steps stop at a control that is gone, and their counts cannot change.

```bash
pnpm design:walk <work>/plan.json --out <work>/before
pnpm design:walk <work>/plan.json --out <work>/try --only home   # one screen, seconds
```

### plan.json (leave out the comments)

```jsonc
{
  "baseURL": "http://127.0.0.1:3000",
  "viewports": { "desktop": [1440, 900], "small": [960, 600], "phone": [390, 844] }, // the first is the main one; small = the smallest window of the app
  "schemes": ["light", "dark"], // dark is photographed at the main viewport only
  "localStorage": { "color-mode": "{scheme}" }, // for apps that keep their own setting
  "hideCss": ".devtools{display:none}",
  "hooks": "./hooks.mjs", // optional: export async function setup(page, entry) for mocks; entry is a screen, a task, or the login
  "login": {
    "path": "/auth",
    "steps": [
      ["fill", "label=Email", "a@b.test"],
      ["click", "button", "Sign in"]
    ]
  },
  "screens": [
    { "name": "home", "path": "/", "ready": "Welcome" },
    { "name": "task-new", "path": "/tasks", "steps": [["click", "button", "New task"]] },
    { "name": "sign-in", "path": "/auth", "signedOut": true },
    { "name": "first-day", "path": "/", "fresh": true }, // any extra key reaches hooks.setup
    { "name": "deleted", "path": "/x", "isolated": true }, // own browser storage: it changes data
    { "name": "home-loading", "path": "/", "showsLoading": true } // a mock in hooks keeps the placeholders; the walk does not wait for them to go
  ],
  "tasks": [
    {
      "name": "add-task",
      "goal": "Remember to call Ana.",
      "start": "/",
      "steps": [
        ["click", "link", "Tasks"],
        ["fill", "label=Title", "Call Ana"],
        ["press", "Enter"]
      ],
      "done": "Call Ana"
    }
  ]
}
```

Actions: `click`, `hover`, `fill`, `select` (last value is the input), `press`, `goto`, `text` (wait for words), `wait` (ms), `scroll` (px).
Targets: a role and its name (`"button", "Save"` or `"button", "/save/i"`), `"label=…"`, `"text=…"`, `"css=…"`; add an index to take another match.

### What comes out

- `<screen>.<viewport>.<scheme>.png`, and `sheet-*.png` with nine screens on one picture. Look at the sheets first.
- `facts.json`: controls and words on the first screen, length in screens, headings in order, unnamed controls, targets under 24px, sideways scroll, font sizes, console errors, and axe violations.
- `task-<name>-NN.png` for each step, and `tasks.json` with presses, fields, and screens.

A run waits for the page to stop changing (`settle` is the longest wait in ms) and for loading placeholders to go (`loading` is their CSS selector, when the app names them otherwise). A line with `STILL LOADING` is a picture of a skeleton that nobody asked for: look why, and never judge or compare it. A screen with `"showsLoading": true` is the loading state on purpose, is not marked, and is reviewed like any other state. A run takes six pages at once with `"concurrency": 6`, and keeps earlier results when `--only` is used, except the row of a screen or task that it tried and could not capture. An `--only` part or a viewport name that matches nothing stops the run. `--schemes light` halves the desktop part. Do one run at a time: two at once slow the server, and pages are then photographed half loaded.

### Reading it honestly

- A count is a reason to look, not a finding. Forty controls can be right in an editor.
- A task run follows a known path. It gives the cost of the path, and says nothing about whether a person would find it. The first-timer role judges that.
- Pictures are taken with reduced motion, so judge motion in the code or live.
- Everything printed under "not captured" is a gap in coverage. Fix the plan or name the gap in the report.

### Setting it up safely

- Use a separate worktree with its own database and ports (`pnpm worktree:env`) when the owner's instance is running or holds real data.
- Fill it with believable invented content: long names, an overdue item, an empty list, a full list. Empty demo screens hide most problems.
- For a desktop or mobile shell, mock its bridge in `hooks.mjs`; the specs in `apps/e2e` may have one to reuse.

## Report and test script

Write for the owner of the app, and not for designers. Pictures first, short sentences, no scores that pretend to be measurements.

### At gate 2

1. **In short**: what works, what stands most in people's way, and what we suggest. Three to five sentences.
2. **Who and what for**: the brief in five lines, with the guesses marked, the hazards, and the product profile with a proof picture for each rule.
3. **What gets in the way**: verified findings in order of harm. Each has a picture or a place, who it hits, and the fix.
4. **What must stay**: the good parts.
5. **Directions**: today next to each proposal, the target flow of each top task, what each solves and costs, the trouble that the fresh first-timer and daily expert predict for it, and the recommendation.
6. **How sure we are**: what was not covered, what was mocked, and how many findings the verifier dropped.

End with the one question that the person has to answer.

### After the build

| Top task | Before: presses, fields, screens | After | Trouble spots left |
| -------- | -------------------------------- | ----- | ------------------ |

Then: findings closed and open, what got worse, checks run with their results, and the test script. Mark each task whose steps changed for the new flow. Fewer presses are not better by themselves: a clear extra step beats a hidden shortcut.

### Test with five people

Pick five people from the audience who do not know the app. Thirty minutes each, one at a time, on a copy with invented content. With two very different kinds of users, take five of each.

**Say first:** "We test the app and not you. Please think out loud. I will not help for a while, because I want to see where the app fails."

1. _First screen, five seconds, then hide it._ "What is this app for? What could you do there?"
2. _Tasks._ Give one at a time, as a situation, and without the words of the interface: "Your colleague missed the call and needs the result", and not "Share the meeting".
3. _For each task write down:_ finished alone, finished with help, or gave up; the first thing they pressed; where they stopped and thought; their words for things.
4. _After each task:_ "How easy or hard was that, from 1 to 7?"
5. _At the end:_ "What would you tell a friend that this app does?" and "What nearly made you stop?"
6. _Learning._ Repeat two tasks with the same people after a few days. Faster and without wrong turns means that the app can be learned.

**Reading it:** a problem that two of five people have is real. Fix the ones that stopped somebody, then test again with new people. Five people show problems; they do not give percentages.
