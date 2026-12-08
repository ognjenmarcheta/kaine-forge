---
"@repo/desk": minor
---

The desk config takes `maxIssueCostUsd`, a hard cap in dollars on the agent runs of one issue. The issue state counts `spentUsd` from the cost each run reports, failed runs included, and each Claude run gets the rest as `--max-budget-usd`. When the cap is spent, no agent run starts and the issue stops in `needs-you` with the new code `budget`, labelled in English, German, and Serbian. Without the setting there is no cap. Each run's capability receipt now names the lethal trifecta when the run loads an MCP server that sends data out, such as `context7` or `playwright`. The desk reports it and refuses nothing.
