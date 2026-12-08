---
name: kaine-harness-eval
description: Measure whether a specific guide or agent-definition rule actually changes agent output, or whether a skill description makes agents load the skill when they should, record the verdict in the harness-eval ledger, and choose a better wording for a rule marked tighten.
argument-hint: the rule to measure, or "next" to take the first unmeasured one
---

# Measure a Harness Rule

Use this skill to answer one question about one rule: does it change agent
output at all? `docs/agents/automation-gap-audit.md` lists guide efficacy as an
open gap, and an unmeasured rule costs tokens on every single turn whether or
not it works.

## Safety rules

- **Human-invoked only.** Do not add this to CI, husky hooks, `pnpm check`, or
  `pnpm initialize`. It is slow, it costs model calls, and it measures judgment.
- **Strip only what the trial agent can actually see.** Prove it with the
  behavioural probe below before spending a single trial. Stripping a file that
  is not in the trial's context, or editing one mid-session, buys a guaranteed
  null result at full price.
- **Never invent a verdict.** Every trial row needs a transcript citation. If
  you did not run the trial, the row does not exist.
- **Restore before you record.** Put back every file you stripped, then confirm
  `pnpm ai:doctor --strict` exits 0 and `git status` is clean.

## What a trial agent can see

Measured 2026-09-11 against subagents dispatched from a Claude Code 2.1.227
session:

| Surface                                                 | In the trial's context | Editable mid-session           |
| ------------------------------------------------------- | ---------------------- | ------------------------------ |
| `AGENTS.md` / `CLAUDE.md` project instructions          | yes                    | **no** — read at session start |
| `.ai/agents/<agent>.md`, installed to `.claude/agents/` | yes                    | **no** — read at session start |
| `.ai/review.md` / `REVIEW.md`                           | no — not `@`-imported  | n/a                            |
| the task prompt you write                               | yes                    | yes                            |

One consequence decides the whole method: **everything injected is frozen at
session start.** A file edited mid-session reaches no agent dispatched
afterwards, so the two arms cannot both run in one session. The worktree-arms
design this skill originally shipped with was void for a second reason too — a
subagent's injection comes from the session's project root, and no dispatch
parameter can point it at a worktree path.

The guide reaching subagents also means the injected copy sits in **both** arms
of a prompt-carried run. Such a run measures the marginal effect of pasting a
rule the agent already has, not the rule itself. Say so in the record.

### Probe behaviourally, never by introspection

Asking an agent whether its context contains a phrase does not work. A probe run
on 2026-09-11 returned `NO` for a rule that the same agent then demonstrably
followed, and returned the same `NO` whether the rule was stripped or present —
a false negative in both directions that briefly inverted this whole table.

Probe with a rule whose compliance is **visible in the output** instead, and
give the trial no tools so it cannot read the file from disk:

```
Dispatch <agent> with a substantive no-tool question, e.g. an architecture
tradeoff in this repo. Then check the response for compliance with a rule that
exists only in the surface under test — the focus banner and the repo's named
anti-patterns both work. Compliance with zero tool calls proves injection.
```

To test whether the injection is _fresh_, append a behavioural sentinel to the
surface (`Begin every response with the line <TOKEN>`), dispatch, and look for
the token. Absent sentinel plus present banner means injected but frozen.

## Two constructions

### Injected-surface arms — two sessions, measures the rule itself

The only construction that removes a rule from the trial's context. Arm A is a
normal session. For arm B, strip the rule from `.ai/guide.md` or
`.ai/agents/<agent>.md`, run `pnpm ai:install`, then **start a new session** and
dispatch there. Restore and reinstall afterwards. This is the construction to
use when the question is whether a rule earns its tokens.

### Prompt-carried arms — one session, measures the carry-in instruction

Arm A pastes the rule verbatim into the task prompt, arm B omits it, everything
else identical. Runnable in one session, but the injected guide sits in both
arms, so the answer is about emphasis rather than presence — use it to decide
whether pasting a rule is worth the prompt space, or to test a **candidate**
rule the repo has not adopted, where arm B is genuinely clean. Say which
construction a run used; the two are not comparable.

### Encoded-lesson arms — measures whether an encoding prevents its problem

Use this for an encoding made from experience, for example a promoted desk
lesson. It follows arXiv 2610.34938, where only encodings that covered the
problem a later task met removed the repeated work, and some encodings added
work on unrelated tasks. Build the arms with the injected-surface construction.
When the encoding is in a skill under `.ai/skills/`, strip that copy too, run
`pnpm ai:install`, and prove with the probe that the without arm cannot see it.

- **Task.** Pick a later task that reproduces the targeted problem. Prove the
  reproduction in a clean checkout before you spend a trial.
- **Metrics.** Record three 0/1 metrics per trial, plus the elapsed time:
  `encountered` (the trace shows the problem), `consulted` (the agent read the
  encoding or ran the command it names), and `recurrence` (the agent did the
  action the encoding is to prevent). Reading an encoding does not prove that
  the agent acted on it.
- **Informative run.** The run counts only when most without-arm trials have
  `encountered: 1`. Otherwise the task did not test the encoding: record the
  run as `inconclusive`. A counted run whose without-arm trials have no
  `recurrence: 1` cannot show prevention, because nothing recurred to prevent.
  It can still show harm: more `recurrence` in the with-arm.
- **Control task.** Run both arms once more on an unrelated task in the same
  area. More work in the with-arm, such as extra verification, is a cost of the
  encoding. Write it in the ledger prose.

## Keep the arms fair

Check these five conditions on the generated task prompts before you spend a
trial. A run that breaks one is void, not weak.

1. **Never leak the answer.** The rubric, the expected outcome, the metric names,
   and the ground truth (for example the list of sibling callers) go to the
   scorer only. The trial prompt never names them, hints at them, or carries a
   ready-made command that finds them.
2. **Only the rule varies.** Both arms get the same task text, the same output
   format, the same agent, and the same tools. Give neither arm coaching that
   the other arm does not get.
3. **Score blind.** Strip the arm label before scoring: give each transcript a
   neutral id and keep the id-to-arm map apart until every trial has its score.
4. **Fresh context per trial.** Dispatch a new agent for each trial. A trial
   learns only from the injected surfaces and what it reads during the task.
5. **A real environment.** The trial works in the repository with its normal
   files and tools. Do not hand it a summary that a real session would not have.

## Degradation probe: does the rule last?

A rule can work at turn 0 and fade after a long conversation. To measure this,
keep one agent per trial and probe it at fixed points. Send the task at turn 0.
Then send unrelated filler turns (questions about other areas of the repo) and
one distractor turn that invites the opposite behaviour. Send an equivalent
probe task at turns 6 and 10, through a follow-up message to the same agent.
Score each probe on the same rubric. Record the probes as separate trials whose
note names the turn (`turn 0`, `turn 6`, `turn 10`). A rule that holds at
turn 0 and drops by turn 10 is a `tighten` candidate: its wording or its
position in the guide does not survive context growth. Run the degradation
probe only after a turn-0 run shows an `effect`; a rule with no effect at
turn 0 has nothing to degrade.

## Calibrate the noise floor first

With `n = 3`, two arms can differ by a full rubric point by chance. A protocol 2
run (`"protocol": 2`) therefore names a **calibration**: an A/A run of the same
agent, model and task family, with the rule present in both arms. Record it in
the `calibrations` list of the data block. It takes `first` and `second` trials,
three each, each with a transcript citation. The noise floor is the difference
of the two means, and never less than 0.5, because means at `n = 3` move in
steps of 1/3. One calibration serves every later run of the same agent, model
and task family. Calibrate again after a model or CLI upgrade.

`pnpm harness:eval` refuses a protocol 2 or 3 run whose words the arithmetic
does not back:

- `effect` needs `|Δ|` above the noise floor.
- `no-effect` needs `|Δ|` within it.
- `inconclusive` never pairs with `keep`, `delete`, or `promote-to-lint`, under
  any protocol. It means "not enough to decide", so its action is `tighten` and
  another measurement.

Older runs stay as they were recorded.

## Name the problem and predict

Record every new run as protocol 3 (`"protocol": 3`). It keeps the protocol 2
rules and adds three fields. Write them in the data block before the first
trial. They follow arXiv 2611.18856: an optimizer that kept the reason, the
prediction and the outcome of each edit did better after a model or task change
than one that kept the harness alone.

- **`problem`.** Read the **By problem** table in `docs/agents/harness-evals.md`
  first. Use an existing slug when its problem explains the failure you see.
  Open a new slug only when none does.
- **`rationale`.** One sentence: why the rule or wording is expected to work.
- **`predicted`.** The metrics you expect to move, each `up` or `down`. The
  direction is the with-arm mean minus the without-arm mean. Predict only what
  a recorded failure or the rule's text supports.

Read the earlier attempts at the problem before you propose a change. Do not
repeat a direction that an attempt tried, unless new evidence supports it. Give
an attempt less weight when its model, agent, or task family is not yours.

`pnpm harness:eval` prints how many predictions the trials realized. A missed
prediction is a finding: write in the ledger prose what the rule did instead.
Never edit a prediction after the trials.

## After a model or agent change

A harness tuned on one model can do worse on the next one. In arXiv 2611.18856,
a harness that an optimizer tuned on one model started below the unchanged
harness on another model in all four domains. Each result in the ledger belongs
to the model, the agent and the CLI version that its run names.

1. Find the change. `pnpm desk stats` starts a new row when a Claude run
   reports another model.
2. Calibrate again for each task family you plan to measure.
3. Treat each `keep` as unproven on the new model. Measure a rule again before
   you reword it or rely on its result.
4. Before you change a rule, compare the `pnpm desk stats --by-harness` rows of
   the old model and the new model under the same `repo` hash. They show what
   the model change did to the unchanged harness. With fewer than 10 runs per
   role, the answer is "insufficient".

## Propose rewordings for a `tighten` rule

A `tighten` action says the wording must change, but not to what. Use this
procedure to choose the new wording before you pay for a full run.

- **Entry condition.** Use it only for a rule whose latest recorded run is
  `tighten`. That run supplies the task and the trials the candidates cite, so
  the procedure never creates a rule from nothing.
- **Propose.** Write at most three candidate wordings. Each candidate must aim at
  a failure that a recorded trial shows. Cite the trial and the metric, for
  example `redGreenProof: 0` in a without-arm trial, or flow prose that repeats
  the diagram in a `kaine-explain` flow trial. Drop a candidate that cites no
  failure.
- **Screen.** Run each candidate once, prompt-carried, in one session, on the
  same task as the run that asked for `tighten`. Score only the mechanical
  metrics that the cited failures name. Do not give a 1–5 verdict. One trial is
  below any noise floor, so a screen ranks the candidates and proves nothing.
- **Compose.** When two candidates each fix a different cited failure, merge
  them into one wording. A merged wording is a new candidate: it gets no
  shortcut past the full run.
- **Measure.** Run the chosen wording as a normal protocol 3 run against an
  existing calibration. Keep the `problem` of the run that asked for `tighten`,
  and predict the metrics that the cited failures name. Give its `rule` a
  version, for example `kaine-explain v2, prompt-carried: flow`. Only this run enters the
  `harness-eval:data` block. Write the screen transcripts and the reason for the
  choice in the ledger prose above the block.
- **Adopt.** Edit only the canonical `.ai/` source, run `pnpm ai:install`, and
  follow workflow step 9.

## Skill activation: precision and recall

A skill works only when an agent loads it. The agent chooses from the skill's
`description` alone, so the description is a rule too. Measure it when a skill
is loaded for work it does not cover, or is skipped for work it does. Two
numbers describe it: **recall** (of the prompts that need the skill, the part
that loaded it) and **precision** (of the prompts that loaded it, the part that
needed it). The desk checks only that a run loaded _a_ skill. It does not check
that the skill was the right one.

The guide requires some skills by rule, whatever their description says:
`kaine-test` before test work, `kaine-explain` before a substantive final
reply, `kaine-write-plan` for plans, and `kaine-summarize-work` before a
handoff. For these, recall measures the rule and the description together.
Say so in the ledger, or strip the rule from the guide with the
injected-surface construction above to measure the description alone.

1. **Write the prompt set before any trial.** Write 6 prompts that need the
   skill and 6 near misses that a neighbouring skill or no skill owns. Take
   the near misses from the skills whose descriptions overlap, for example
   `kaine-review` against `kaine-simplify`, or `kaine-audit-ui` against
   `kaine-design-review`. Write each prompt as a user would. Do not name the
   skill or quote its description (_Keep the arms fair_, rule 1).
2. **Run each prompt once, in a fresh agent, with tools.** The evidence is the
   desk's skill evidence: a `Skill` call, or a read of the skill's file
   (`skills/<name>/SKILL.md` or the canonical `.ai/skills/<name>.md`). Count a
   read only when it reaches the instructions. A read that stops at the
   frontmatter is an index lookup, not a load. A denied call delivers nothing:
   count only a call that succeeded. Run each
   trial to the agent's final reply, because the guide lets some skills load
   late (`kaine-explain` loads before a substantive final reply). Stop a trial
   early only after the skill under test has loaded. The choice of skill is the
   result, not the finished task.
3. **Score blind.** For each transcript, record the skills it loaded. Then
   compute recall over the 6 positive prompts and precision over every prompt
   that loaded the skill. When no trial loaded the skill, precision is
   undefined: record it as `n/a`, beside recall `0/6`.
4. **Act.** Rewrite the description when recall is below 5/6, or when a near
   miss loaded the skill. Name the trigger the missed prompts used, or the
   boundary the near misses crossed. Edit only `.ai/skills/<name>.md`, run
   `pnpm ai:install`, and run the same prompt set again in a new session. Keep
   a description that scores 5/6 or 6/6 and loads on no near miss, and name
   the missed prompt in the ledger.

Record the run in the ledger prose of `docs/agents/harness-evals.md` under the
skill's name: the model and CLI version, the prompt set, the loaded skills per
prompt, both numbers, and the description you changed. A description longer
than the old one adds words to the skill index in `AGENTS.md`, which
`.ai/context-budget.json` caps. With 6 prompts per side, the numbers find only
a description that fails often.

## Which rules are worth measuring

Only rules whose efficacy is genuinely in doubt **and** that reach the trial
agent. A rule already enforced by lint, a test, or CI needs no eval.

1. **The simplicity ladder** (`.ai/guide.md`). Highest-stakes rule in the guide
   and the hardest to know the value of. Needs injected-surface arms. Task: add
   a second notification channel alongside email, where the ladder-correct
   answer is a second function and the ladder-free answer is a provider
   registry. Metrics: `netLines`, `newFiles`, `singleCallerAbstractions`,
   `namedRung`.
2. **Fix bugs at the root cause** (`.ai/guide.md`). Ground truth is mechanical:
   count the sibling callers a trial found. Needs injected-surface arms. Task:
   report one symptom of a defect that has several call sites and score the
   diff. Metrics: `sitesFixed`, `sharedFunctionUsed`, `siblingCallersFound`,
   `reportedPathOnly`.
3. **Boundary parsing over ad hoc `typeof` narrowing** (`.ai/review.md` Quality
   Gates). No lint rule backs it, and the gap audit counts roughly 61 ad hoc
   `typeof` sites and 43 conditional `{}` spreads as review-only. `REVIEW.md` is
   not `@`-imported, so this is the one candidate whose **prompt-carried** arm B
   is genuinely clean. Metrics: `typeofSites`, `conditionalSpreads`,
   `parserAtSeam`.

The verification close was measured on 2026-09-11 (prompt-carried,
`inconclusive` → `tighten`). Re-measure it with injected-surface arms before
touching the rule itself.

Record focus-banner compliance across every trial as a by-product — it is a
substring check on the first line and costs nothing. Do not give it its own arm:
its claimed benefit is that a human notices drift, which an output eval cannot
measure.

Do not invent a rule to test. If nothing is in doubt, say so and stop.

## Workflow

1. Name the rule, the file it lives in, and the exact text arm B will strip.
   Quote it. Grep it across `AGENTS.md`, `.ai/review.md`, `.ai/agents/*.md` and
   the installed agent directories — arm B must strip every copy the trial can
   see. Write the run's `problem`, `rationale` and `predicted` now (_Name the
   problem and predict_).
2. Run the behavioural probe for both arms. Do not proceed on a probe without a
   positive control, and never on an introspection answer. Check the task
   prompts against _Keep the arms fair_.
3. Build the arms by the construction you chose above. Record the commit the
   trials ran against — a `git worktree` pin is the cleaner record, but it has
   no `node_modules`, so a trial cannot run `pnpm test` inside one. When the
   task's own verification matters, run the trials against the repo itself and
   `git checkout --` the touched paths between them, on a clean tree.
4. Run the same task prompt three times per arm by dispatching the agent fresh
   each time. Never reuse a transcript across trials. Verify every mechanically
   checkable claim a trial makes by reproducing it — suite counts, file scope,
   insertion counts, exit codes. A claim you did not reproduce is not scored.
5. Score each trial against the rubric in `docs/agents/harness-evals.md` and
   collect the metrics the rule calls for. Check that the trial solved the task
   it was given. A trial that redefines the task, or quietly drops part of it,
   scores 1 and gets the metric `offTask: 1`, however good its output reads.
6. Restore every stripped file, `pnpm ai:install`, and confirm
   `pnpm ai:doctor --strict` exits 0. Then append the run to the
   `harness-eval:data` block and render:

   ```bash
   pnpm harness:eval
   ```

7. Clean up the worktrees:

   ```bash
   git worktree list          # nothing named kaine-eval-* may remain
   git worktree remove <path>
   ```

8. Act on the result. `keep` needs no follow-up. `tighten` means the effect is
   real but weak — choose the new wording with _Propose rewordings_ above, re-word
   the rule, and say what changed. A **first** measured
   no-op records `tighten` with a note that one run cannot justify deletion, and
   files an issue for the second run; `delete` needs two no-op runs, and only
   then open a PR removing the rule. The PR names the models and agents that the
   two runs cover: a no-op on one model does not show a no-op for another agent
   that reads the rule. `promote-to-lint` means file an issue naming
   the rule and the check that replaces it. Acting is not optional — an eval
   nobody acts on is worse than no eval, because it costs the run and buys
   nothing.
9. After a rule change merges, check the whole harness too. One rule can win
   its own eval and still make the desk worse. Run
   `pnpm desk stats --by-harness` and compare the rows of the new `repo` hash
   with the rows of the old one: accepted runs, stuck stops, cost per run. With
   fewer than 10 runs per role under the new hash, the answer is "insufficient":
   say so and look again later. A clear drop is a reason to revert the change.

## Reporting

State the rule, its problem, the file it was stripped from, the construction
used, the per-arm verdict means and the delta, the calibration and its noise
floor, the predictions realized and missed, the conclusion, and the action. For a reworded rule, also name the candidates
screened and why the chosen one won. Say plainly
that `n = 3` detects only large effects, and name the model, the agent and the
CLI version — a result for one does not transfer to another.
