---
name: kaine-ideas
description: Generate 10 breakthrough ideas, each grounded in a checked research paper from a different field, with a one-week test and a kill criterion. Ask for "10 more" to get the next batch.
argument-hint: product, feature, user problem, or market — or "10 more"
---

# Research-Grounded Ideas

Use this skill to produce 10 ideas for a product, feature, workflow, or market. Each idea rests on a real research paper and meets the `kaine-innovate` bar: breakthrough, innovative, creative, out of the box, best quality, built to win the market. Ask for "10 more" to get the next batch. The research behind each step is in `docs/agents/ideation-research.md`.

## Goal and non-goals

- Goal: 10 ideas that are new, feasible, defensible, and grounded in checked research, each with a test that takes one week or less.
- Do not build an idea, file an issue, or open a PR unless asked. After the owner picks, `kaine-product-review` sizes the idea and `kaine-write-issue` records it.
- Cite only a paper whose page you opened in this session. One invented citation removes the reason to trust every idea.
- Do not copy a competitor's product. Ground each idea in a mechanism from the research, not in a feature list.

## Inputs

- **Target:** the product, feature, user, or problem. When none is given, read `README.md` and `CONTEXT.md` and state the target you chose. Ask only when two targets give different ideas.
- **Win metric:** the one metric that "win the market" means here, such as activation, retention, cost to serve, speed, or trust. When the owner names none, choose one and say which.
- **Earlier batches:** the ideas and papers already given in this conversation. They are banned.

## Steps

1. **Frame.** Write one sentence each: the user, the job they do, the best alternative they use today, and the win metric.
2. **Ban the obvious.** List the 10 ideas that a typical model gives first for this target. A final idea may not repeat one unless it uses a new mechanism, and then it says which.
3. **Pick fields.** Use at least six fields for the 10 ideas, at most two ideas from one field, and at least three fields far from software. Examples: ecology, epidemiology, behavioral economics, operations research, control theory, neuroscience, linguistics, game theory, materials science, sociology, sports science.
4. **Find papers.** Search each field with mechanism words, not product words: "quorum sensing threshold", not "viral growth app". Use Semantic Scholar, OpenAlex, arXiv, PubMed, or Google Scholar. Open each paper's page and record the title, authors, year, venue, DOI or arXiv link, and the one finding that you use. Prefer peer-reviewed and replicated findings. Mark a preprint, a single small study, or a failed replication.
5. **Bridge.** For each paper, write one line: the paper shows that A produces B; our user needs B; the idea applies A. Drop a bridge that needs more than one leap.
6. **Generate wide.** Write at least 30 candidates. Work on each field on its own first, then combine across fields. Give each candidate your estimate of how likely a typical model is to suggest it, and keep the low-likelihood candidates in the pool.
7. **Score and select.** Score each candidate from 1 to 5 on novelty, impact on the win metric, feasibility, defensibility, and evidence strength. Pick in order of total score, but skip a candidate whose mechanism matches an idea already picked. The 10 must include at least two that ship in under a week, and at most two moonshots, marked as such.
8. **Attack.** For each pick, write the strongest objection and the kill criterion.
9. **Check before output.** Every link was opened. No banned idea is left. The field rule holds. Every idea has a test and a kill criterion.

## Output

Start with a table: number, idea, field, paper (short), the five scores, and test time. Then write one card for each idea:

```markdown
### 1. <Name> — <one-line pitch>

- **Paper:** <Authors> (<year>). _<Title>_. <Venue>. <link> — <the finding used>
- **Bridge:** <finding> → <user need> → <mechanism in the product>
- **Not obvious because:** <the default idea it beats>
- **Wins because:** <the win metric it moves and the moat>
- **One-week test:** <what to build or measure> — continue if <threshold>
- **Kill criterion:** <the result that proves it wrong>
- **Risks and confidence:** <high, medium, or low, and why>
```

End with the top three picks and one reason each, then the fields that the next "10 more" will explore.

## 10 more

Ban every earlier idea and paper. Use unused fields first. Continue the numbering (11 to 20, then 21 to 30). Do not lower the bar to fill the count: give fewer ideas and say why.

## No web access

Say so at the start. Mark every citation `unverified (from memory)`, and give fewer ideas rather than invent a paper.

## Headless runs (Agent Desk)

When the prompt supplies a result schema, fill the schema. Do not ask the user a question. State the target and win metric that you chose as findings. Do not print a banner or add any text outside the schema.
