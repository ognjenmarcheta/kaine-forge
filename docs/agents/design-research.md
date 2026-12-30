# Design Research

The research behind the steps of `kaine-design-team`. Change a step only with a finding that replaces its source. "Read" means that the paper or article itself was opened; "abstract" means only its summary. Most studies of AI reviewers used older models, so take the direction and not the number.

## Easy to Learn

| Finding                                                                                                                                                 | Source                                                                                                                                                                                                 | Step it drives                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Tutorials interrupt, are often skipped and soon forgotten, and do not make people do better at the task. They help with truly new kinds of interaction. | [NN/g](https://www.nngroup.com/articles/onboarding-tutorials/), read                                                                                                                                   | build no tour. Help stands beside the step that needs it.                           |
| Learnability has three parts: the first use, how fast people improve, and how fast they end up. A wizard can win the first and lose the last.           | [NN/g](https://www.nngroup.com/articles/measure-learnability/), read                                                                                                                                   | choose by how often people come: weekly users need the first, daily users the last. |
| Pages that look simple and typical for their kind are found more appealing, within the first 50 ms.                                                     | [Tuch et al. 2012](https://research.google/pubs/the-role-of-visual-complexity-and-prototypicality-regarding-first-impression-of-websites-working-towards-understanding-aesthetic-judgments/), abstract | use the pattern people know, and put character into content, type, and detail.      |
| In a test with 80 people, a shop that was easier to use was found more beautiful afterwards. The more beautiful one was not found easier.               | [Tuch et al. 2012](https://research.google/pubs/is-beautiful-really-usable-toward-understanding-the-relation-between-usability-aesthetics-and-affect-in-hci/), abstract                                | repair flows before looks.                                                          |

## AI as Reviewer

| Finding                                                                                                                                                               | Source                                                                         | Step it drives                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| GPT-4o found 21% of the problems that experts found, and named 27 others.                                                                                             | [Guerino et al. 2025](https://arxiv.org/abs/2506.16345), abstract              | verify findings, and expect to miss some.             |
| Another setup found 73% and 77% of the known problems in two apps, more than five experts together. It was weak at problems across screens and at design conventions. | [Zhong et al. 2025](https://arxiv.org/abs/2507.02306), abstract and conclusion | let one role compare screens with each other.         |
| Three runs agreed on whether there is a problem in 84% of the cases, and on its exact severity in only 56%.                                                           | [Platt et al. 2025](https://arxiv.org/abs/2512.04262), abstract                | rate severity apart from finding, with a reason.      |
| Critiques differ much in whether they lead to a better interface, and dashboards and chats are harder to improve than documentation or pricing pages.                 | [UXBench 2026](https://arxiv.org/abs/2606.16262), read in part                 | ask for a place, evidence, and a fix in each finding. |

## AI as User

| Finding                                                                                                                                                                              | Source                                                              | Step it drives                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| AI finished 97 to 100% of the tasks, people 88%. People ran into 10 trouble spots, and all AI runs together into 3. Asked to predict trouble spots with context, AI did much better. | [Zhong et al. 2026](https://arxiv.org/abs/2512.03568), read in part | ask the first-timer to predict failure, and never to "try the app". |
| Invented users are too positive and say that they finish everything.                                                                                                                 | [NN/g](https://www.nngroup.com/articles/synthetic-users/), read     | make no claims about users from AI personas.                        |

## AI as Designer

| Finding                                                                                                                                                                                                                    | Source                                                                 | Step it drives                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Short prompts gave generic and random designs. Detailed requirements and pictures gave designs close to those of professionals. Weighing trade-offs stayed weak.                                                           | [NN/g 2025](https://www.nngroup.com/articles/ai-prototyping/), read    | brief first, and let the person choose the direction.                         |
| Three rounds of looking at the rendered page and correcting it raised the score by up to 17.8%. Asking for improvement without looking gave 1.5%. The last round was not always the best, and the code got slightly worse. | [Sansford et al. 2026](https://arxiv.org/abs/2604.05839), read in part | look at pictures each round, stop after three, keep the best, clean the code. |

## Standards to Check Against

[Nielsen's 10 heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [W3C cognitive accessibility](https://www.w3.org/TR/coga-usable/) · [Vercel web interface guidelines](https://github.com/vercel-labs/web-interface-guidelines) · [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) · [Material 3](https://m3.material.io/)

## Limits

- The numbers come from other apps, models, and tasks. They show a direction, not a gain for this repo.
- No harness trial has measured this skill yet. Record trials in `docs/agents/harness-evals.md` with `kaine-harness-eval`.
