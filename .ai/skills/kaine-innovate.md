---
name: kaine-innovate
description: Push any answer, plan, or design past the obvious one to a bolder answer that is grounded in checked evidence, feasible, and paired with a cheap kill test. Add it to any skill or prompt.
argument-hint: the task, plan, design, or answer to raise
---

# Innovate

Apply this bar to any task: a plan, a feature, a screen, an architecture choice, a name, or a draft. Another skill or a prompt adds it with one line: "Apply kaine-innovate."

The bar: breakthrough, innovative, creative, out of the box, best quality, built to win the market. "Be creative" alone gives the answer that every model gives. These steps turn the bar into checks. The research behind each step is in `docs/agents/ideation-research.md`.

## Goal and non-goals

- Goal: one answer that is clearly better than the obvious answer, the evidence for it, and the cheapest test that can prove it wrong.
- Keep the host task's scope. A bolder answer is a better answer to the same question, not a bigger project. Give a larger idea as a separate option for the owner.
- Do not invent papers, numbers, quotes, or demand. Cite what you checked, or say that there is no evidence.
- Do not trade correctness, security, accessibility, organization scoping, or repo rules for novelty. A novel answer that breaks does not win.
- You recommend; the owner decides.

## Steps

1. **Name the default.** Write the answer that a competent team, or any other model, gives first, in one to three lines. It is the baseline to beat, not the answer.
2. **Widen before you judge.** Write at least five different candidates. Give each your estimate of how likely a typical model is to suggest it. Keep at least two below 10%. Use one lens for each candidate at minimum:
   - Inversion: remove the main assumption, or do the opposite.
   - Far analogy: take a working mechanism from biology, markets, logistics, games, physics, or another industry.
   - 10x, not 10%: what makes the outcome ten times better, cheaper, or faster?
   - Constraint flip: make the hardest constraint the feature.
   - Delete it: the step, screen, or system does not exist. What replaces it?
3. **Combine.** Build the strongest answer from a conventional base plus one or two unusual elements. An answer that is strange in every part usually fails. An answer that is familiar in every part does not win.
4. **Ground.** Give each finalist one supporting fact: a paper, a measured result, a repo fact, or a user signal. Open a citation's DOI, arXiv, or publisher page before you use it. Mark a fact that you cannot check `unverified`.
5. **Gate.** Score each finalist from 1 to 5 on novelty, user impact, feasibility in this repo, and defensibility (how hard a competitor finds it to copy). Drop a finalist with feasibility below 3 unless the owner asked for moonshots. Ideas that look most novel before the build often lose the most value after it.
6. **Attack.** Write the strongest objection to the top finalist and answer it. Name the kill criterion: the result that proves the idea wrong.
7. **Decide.** Pick one. Give the cheapest test that takes one day to one week, and the result that means continue.

## Output

Add this block to the host task's output, or use it as the whole answer. When the host skill has a report format, keep that format and put the block inside it. Do not repeat the steps.

- **Obvious answer:** one line.
- **Recommended answer:** the answer, and why it beats the obvious one.
- **Evidence:** each fact or citation, marked checked or `unverified`.
- **Scores:** novelty, impact, feasibility, defensibility.
- **Strongest objection:** and the reply.
- **Cheapest test:** what to build or measure, the time it takes, and the kill criterion.
- **Also considered:** the other finalists, one line each.

## When not to apply

- A factual question, a bug with one correct fix, or a choice that a repo rule or ADR already decides. Say so in one line and do the task.
- A request for many ideas. Use `kaine-ideas`, which applies this bar to each idea.

## Headless runs (Agent Desk)

When the prompt supplies a result schema, fill the schema. Do not ask the user a question. Put the output block in the schema's closest field, and record each unchecked fact as a finding. Do not print a banner or add any text outside the schema.
