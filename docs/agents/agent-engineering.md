# Manual evaluations, local reports, and sandboxed trials

These tools are opt-in. Ordinary tests, builds and CI never dispatch a model.
Implementation status (2026-09-27): readiness inspection, MCP pins, explicit startup
probes, offline fixtures, comparable reports and context snapshots are available.
Isolation certification and live comparisons remain blocked or pending.
No paid model calls are part of this implementation or ordinary CI.

## Installation readiness and MCP startup

```sh
pnpm ai:install --agent codex --agent claude --non-interactive
pnpm ai:doctor --strict
pnpm ai:doctor --agent codex --local --json
pnpm ai:doctor --agent claude --local --json
# Explicit process/network check; no model or application-tool calls:
pnpm ai:doctor --agent codex --local --probe-mcp --json
```

Doctor and SessionStart share content-based inspection. A canonical skill edit
fails readiness even if timestamps stay unchanged. The installer records selected
skill/MCP names in gitignored `.ai.local/installations/<agent>.json`, without
credentials. Reinstallation preserves subsets, personal settings, hooks and
unmanaged MCPs. Explicit `--skill`/`--mcp` changes the selection; new installs retain
existing defaults. Empty directories and personal-only configuration receive defaults.
Interactive MCP installation retains team defaults when no optional server is chosen.
Noninteractive regeneration preserves recorded empty selections and legacy managed subsets.
Malformed configuration fails verification.

Metadata version 2 separates requested names from `ownedMcps`. Missing skill prerequisites
remain visible in readiness; they do not erase the selection or remove an installed skill.
Removed canonical MCPs are deleted only when ownership is known. Explicit personal overrides
remain personal. Version 1 metadata migrates on installation; ambiguous legacy names are
preserved with a warning. Metadata contains no credentials.

`--strict` retains the CI contract: tracked drift and canonical policy errors fail;
absent local-only integrations remain advisory. Local checks fail for missing/stale
selected artifacts and missing enabled-server prerequisites. Unselected optional
integrations do not fail them. Startup inspection has a four-second timeout.
Missing dependencies or failed inspection produce `not-verified` and a recovery
command. Startup never certifies MCP connectivity or sandbox enforcement.

`--probe-mcp` sends initialize/initialized only. Each stdio server has a bounded
30-second startup, which matches Claude Code's default `MCP_TIMEOUT`, and process-tree cleanup. Results include a separate `cleanup` status.
Cleanup launch errors, nonzero termination, timeout or an unconfirmed exit prevent a pass.
Initialization and cleanup failures are retained together. Raw server output and environment
values are not printed. This proves initialization, not tool behavior. A remote
(`url`) server reports `not-probed` with the reason "remote, not probed"; it does not fail
or pass the run. Other transports have no passing startup claim. Probes stay out of hooks and ordinary CI.

`validateMcpServers` runs in doctor and install: each server sets exactly one of `command` or
`url`, and a `url` starts with `https://`. `validateMcpPins` runs in doctor and AI tests. It
exempts remote servers, which launch no local package. Guard checks also validate dependency pins
in repository-owned hook launch definitions. Updates follow the existing
[dependency triage workflow](../../.ai/skills/kaine-triage-deps.md).

| Server          | Exact launch dependency                             | Default | Verification on 2026-10-20 |
| --------------- | --------------------------------------------------- | ------- | -------------------------- |
| context7        | `@upstash/context7-mcp@4.1.1`                       | yes     | initialization passed      |
| better-auth     | remote `https://mcp.better-auth.com/mcp`            | yes     | not probed (remote)        |
| playwright      | `@playwright/mcp@0.0.82`                            | yes     | initialization passed      |
| serena          | PyPI `serena-agent==2.1.0` through `uvx`            | yes     | initialization passed      |
| chrome-devtools | `chrome-devtools-mcp@1.10.1`                        | opt-in  | initialization passed      |
| filesystem      | `@modelcontextprotocol/server-filesystem@2026.8.31` | opt-in  | not probed                 |
| firecrawl       | `firecrawl-mcp@3.25.5`                              | opt-in  | not probed                 |
| graphify        | local `graphify-mcp` executable                     | opt-in  | not probed                 |
| gitbutler       | local `but` executable (`but mcp serve`)            | opt-in  | initialization passed      |

Every `npx` launch starts with `--prefix=.ai`, and `validateMcpPins` enforces it. From the
repository root, `npx` first scans the pnpm `node_modules` tree for a local copy. On Windows
on 2026-10-20 this took 4–6 s per server with a warm npm cache and more than 90 s with a
cold one, so Claude sessions hit the 30-second start-up limit and lost every server. `.ai`
has no `node_modules`, so the scan is instant: warm Context7 initialization fell from
about 5 s to about 1.2 s. Before the change, two probe runs (10-second limit) timed out on
filesystem, Context7, Playwright and Serena. Serena alone needs about 10 s, which is why the
probe limit is now 30 s. After the change, Context7, Playwright, Serena and Chrome DevTools
passed in one 7-second run.

Playwright runs `--headless --isolated --browser chrome --sandbox --output-dir=.ai.local/playwright`:
no window per session, and no profile state shared between sessions. It drives the installed,
auto-updated Google Chrome stable channel with the Chromium sandbox on, not a cached Playwright
Chromium build, so install Google Chrome before you use it. `--output-dir` applies only to
automatically named files: a screenshot with an explicit `filename` resolves against the
workspace root, so give named captures a path under `.ai.local/playwright/` to keep them in
ignored local state. Chrome DevTools runs `--headless --isolated --no-usage-statistics
--no-performance-crux`, which turns off Google usage statistics and the upload of trace
URLs to the CrUX API. Add it with `pnpm ai:install --mcp chrome-devtools` for performance
traces, Lighthouse audits, and network or console inspection that Playwright does not cover.

Filesystem is opt-in because every supported agent has native file tools. Existing
installs keep their recorded selection; drop it with an explicit selection, for example
`pnpm ai:install --agent claude --mcp context7,playwright,serena`.

Claude desktop worktree sessions load project MCP servers from the main checkout's
`.mcp.json`, not the worktree's. The Claude `SessionStart` hook warns when the two differ
and names the main checkout to reinstall. Serena's `--project-from-cwd` then resolves to the
main checkout, so Serena reads and edits that checkout. The hook warns about this too, and
the session uses ordinary file tools for the worktree.

Hooks keep installed AI files current without a manual reinstall. Each `SessionStart` hook
and the Claude `UserPromptSubmit` hook run `.ai/hooks/ai-refresh.mjs`. It runs
`pnpm ai:install --auto` when the path, size, or mtime of a `.ai/` input changed since the
last refresh (`.ai.local/install-stamp.json`). That catches `but pull`, branch switches,
and source edits, which no agent hook event reports. Hand edits to generated outputs
survive until the inputs change; the readiness warning still reports them. `--auto` refreshes
only agents with a recorded selection and writes only untracked files. It reports tracked
drift (`AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`) for the author to regenerate and
commit. Claude sessions refresh both their checkout and `CLAUDE_PROJECT_DIR`, which is the
main checkout in a desktop worktree. Claude reloads skills and subagents without a restart.
An MCP config change needs `/mcp` reconnect or a restart.

The generated `.claude/settings.json` allows the read-only Context7 tools, the Better Auth
documentation tools, and Serena's read-only tools without a prompt. `serena_repl`, Serena edit and memory-write tools, and
all browser tools stay prompted.

### GitButler MCP

GitButler's server (`but mcp serve`, probed with `but` 0.22.3 on 2026-10-23) lists six tools.
The model sees two: `gitbutler_workspace` (stacks, branches, and commits) and
`gitbutler_review_card` (pull request and CI state). The other four are app-only: the server's
MCP App views call them, and a headless Claude Code run on 2026-10-23 could not see them.
Five tools are read-only, and the generated `.claude/settings.json` allows them without a
prompt. `gitbutler_mark_review_ready` turns a draft pull request ready, so it stays prompted.

The server has no commit, push, merge, or land tool. Every GitButler write runs through the
`but` CLI in a shell, where the guarded-command hooks apply: `but land` and
`but pr auto-merge` are denied, `--no-verify` and `--no-hooks` are denied, and force-push
flags ask. That is the difference from GitHub MCP below. The server is opt-in because it
needs the `but` executable, and the Agent Desk does not list it in any capability profile,
because the desk grants non-Serena servers wholesale. See
[ADR 0013](../adr/0013-gitbutler-recommended-vcs-client.md).

### Better Auth MCP

Better Auth's remote server (`https://mcp.better-auth.com/mcp`, server `better-auth` 0.0.1,
listed with HTTP `initialize` and `tools/list` on 2026-10-26) has two tools: `search_docs`
(documentation snippets for a query and a documentation version) and `get_doc` (one full
documentation page or the version index). Both declare `readOnlyHint: true`, and the
generated `.claude/settings.json` allows them without a prompt. The server needs no
credentials and reads no repository data.

It is a default server because better-auth is a core template dependency and the server
returns version-matched documentation for its plugins and flows. The installed package's
types stay authoritative for the exact API. The installer writes it natively for each agent:
Claude `{ "type": "http", "url" }`, Cursor `{ "url" }`, Codex and Grok Build `url = "…"`, and
OpenCode 2.x `mcp.servers` `{ "type": "remote", "url", "disabled": false }`. No `mcp-remote`
stdio bridge runs. Better Auth's agent
skills are a per-contributor install (`npx skills add better-auth/skills`), not vendored,
because team skills must use the `kaine-` prefix; ADR 0013 sets the same precedent for
GitButler's skill.

### Graphify knowledge graph

Graphify 0.9.95 (released 2026-10-23, read at tag `v0.9.95` and installed with `uv` on
2026-10-26) is optional tooling for each machine. `.ai/hooks/graph-status.mjs` holds the one
version pin and the freshness check. The SessionStart hook and `pnpm doctor` print its
`Knowledge graph:` line, and `pnpm graph:status` prints it for agents without a SessionStart
hook. Freshness is commits on either side of the recorded build commit plus working-tree files
changed after the build, not file age.

- Agents must use the graph for impact work (cross-package refactors, plans, and reviews of
  shared code) when the CLI is installed, and refresh a stale graph first. The CLI is the query
  path; the MCP server stays opt-in, because a default server fails at startup on machines
  without the optional executable. Upstream also advises one query path, not both.
- `pnpm graph` runs `graphify update . --force`. On this repo it builds in about 7 s and
  refreshes in about 6 s. Its code path imports no LLM module. The old
  `extract --code-only && cluster-only --no-label` pair clustered twice and wrote
  `Community N` names. `cluster-only` without `--no-label` falls back to `claude -p` for names.
- No PreToolUse nudge: upstream's `hook-guard` pushes the graph before every search, which
  conflicts with Serena for symbol questions. No git hooks: `but commit` skips husky hooks by
  default, so refresh-on-use is the freshness mechanism.
- Every Graphify installer is forbidden (`kaine-graph` lists them). The platform installers
  write into the repo for Cursor, OpenCode, and Gemini, even without `--project`.

### agent-desktop computer use

agent-desktop 1.0.2 (`vercel-labs/agent-desktop`, released 2026-10-30, Apache-2.0, read at tag
`v1.0.2` and installed with npm on 2026-11-01) is optional tooling for each machine. It reads
and operates any desktop app through the OS accessibility tree (AT-SPI on Linux, AX on macOS,
UI Automation on Windows). Agents use it for what Playwright cannot reach: the Tauri window,
which renders with WebKitGTK on Linux, native apps, Firefox, and Chrome started with
`--force-renderer-accessibility`. `.ai/hooks/desktop-cli.mjs` holds the one version pin and the
`agent-desktop status` probe. The SessionStart hook and `pnpm doctor` print its
`Desktop automation:` line. The `kaine-computer-use` skill holds the repo rules.

- It is a CLI, not an MCP server: upstream ships none, and every command prints one JSON
  envelope. Its agent guide is in the binary (`agent-desktop skills get desktop|platform`), so it
  always matches the installed version. The repo does not vendor it.
- It is not a workspace devDependency. The npm package carries about 29.5 MB of native binaries
  for every platform and a `postinstall`, which would run on every `pnpm install`, CI included.
- It acts on the owner's real desktop. Headless ref actions (the default) use semantic
  accessibility calls and move no pointer. The guard hook asks before `--headed` (real pointer
  and keyboard), `clipboard-get`, `close-app`, `dismiss-all-notifications`, and
  `notification-action`. The matcher moves agent-desktop's leading global options after the
  subcommand, so `agent-desktop --session s1 clipboard-get` still matches.
- Linux needs the user's graphical session and a running AT-SPI bus. On Wayland, no client can
  bring another client's window forward, and pointer gestures (`hover`, `drag`, `double-click`)
  refuse; observation, semantic actions, and `press` still work. Verified on Ubuntu 26.04 GNOME
  Wayland: `status` reports `window`, `sheet`, `alert`, `menu`, and `system-tray`, and a Chrome
  instance with a throwaway profile exposed the sign-in form's Email and Password fields.
  `pnpm smoke:desktop` passed there: the desktop window showed the sign-in screen.
- `pnpm smoke:desktop` checks that the Tauri window opens on the sign-in screen. It needs
  `pnpm dev:web` and the Tauri Linux system libraries. It stays local: a CI run needs Xvfb,
  D-Bus, AT-SPI, and WebKitGTK on the runner, and the desktop app has no native features yet.

### worktrunk worktree manager

worktrunk 0.81.0 (`max-sixty/worktrunk`, MIT or Apache-2.0, read at worktrunk.dev on 2026-11-03)
is optional tooling for each machine. ADR 0024 records the decision. `wt switch -c -x <agent>
<branch> -- '<task>'` creates a worktree, runs the project hooks in `.config/wt.toml`, and starts
the agent there. `.ai/hooks/worktrunk-cli.mjs` holds the one version pin and the `wt --version`
probe. The SessionStart hook and `pnpm doctor` print its `Worktrunk:` line.

- It is a Rust CLI, not an npm package, so it is not a workspace devDependency. Install it with
  `cargo install worktrunk --version 0.81.0` or `brew install worktrunk`.
- The `pre-start` hooks block until the worktree is ready. They copy only the gitignored files
  that `.worktreeinclude` lists (`--require-include`), run
  `pnpm install --frozen-lockfile --prefer-offline`, build `./packages/*`, set per-branch ports
  with `scripts/worktree-env.mjs`, and run `pnpm ai:install --auto`. worktrunk asks each machine
  to approve these commands once, and again after they change. `--no-hooks` skips them.
- worktrunk matches `.worktreeinclude` against the entries git reports as ignored. `.gitignore`
  ignores `.ai.local/*` rather than `.ai.local/`, so git reports each entry and the include list
  can copy `mcp.env` and `installations/` without desk state or browser profiles. Claude Code
  desktop reads the same `.worktreeinclude`.
- Verified on 2026-11-03 (Ubuntu, tmpfs scratch clone): a new worktree was ready in under
  20 seconds, the package build was 18 of 18 cache hits, and web and API ran on their hashed
  ports with the web proxy reaching the API. `wt list` renders `[list] url` with `branch` as the
  only variable, so the primary checkout's URL is keyed to `main` and `gitbutler/workspace`.
- Copy-on-write needs APFS, btrfs, XFS, or ReFS. On ext4 every copied file is a full copy, so
  `node_modules` and `.tauri-target` stay out of `.worktreeinclude`: pnpm hardlinks from its
  store instead.
- The guard hook denies `wt merge` and `wt step push`, which merge into the local target branch
  without a pull request. It asks before `wt step prune` and forced `wt remove`, which can delete
  a desk worktree or unmerged work. The matcher moves `wt`'s leading global options after the
  subcommand.
- The worktrunk agent plugins are a per-contributor install (`wt config plugins claude install`,
  `wt config plugins codex install`), not vendored, like GitButler's skill (ADR 0013). They add
  activity markers to `wt list`, and the Claude plugin routes `isolation: "worktree"` subagents
  through `wt switch --create`. Worktrunk's LLM commit messages are not used: agents commit with
  `but` or git under commitlint.

### T3 Code agent harness

T3 Code 0.1.7 (`pingdotgg/t3code`, MIT, read at t3.codes on 2026-11-09) is optional tooling for
each machine. It runs the agent CLIs that are already installed and signed in (Claude Code,
Codex, OpenCode, and others) as threads in one desktop, web, and phone app. `t3.json` at the
repository root is its project file.

- Install the `t3` command with `curl -fsSL https://t3.codes/install.sh | sh`. The script checks
  the release checksum and needs no sudo. Then run `t3 service install`. Run one T3 server per
  machine. A desktop app on the same machine turns off **Settings → Environments → Local
  environment** and connects to that server.
- `t3.json` gives the project three actions. **Setup worktree** runs
  `scripts/t3-worktree-setup.mjs` once in each new T3 worktree and holds the agent until it
  exits. It does the steps of the worktrunk hooks: it copies what `.worktreeinclude` lists from
  `T3CODE_PROJECT_ROOT`, installs, builds `./packages/*`, sets ports with
  `scripts/worktree-env.mjs`, and runs `pnpm ai:install --auto`. The ports come from a hash of the
  worktree path: web 10000-14999, API the web port plus 5000. **Dev** runs `pnpm dev` and stops
  when the thread settles. **Check affected** runs `pnpm check:affected`.
- T3 Code does not run `t3.json` actions on its own. Import them once for each project: **Settings
  → Projects → Actions → Import scripts → Import from t3.json**. T3 Code 0.1.7 ignores
  `stopOnSettle`, which a later release reads; the other fields work.
- New threads run in the project checkout by default, which fits a checkout on
  `gitbutler/workspace`. When the checkout is on `main` or holds your own uncommitted work, set
  **Settings → Threads → New threads** to a new worktree, so each thread gets its own branch. T3
  Code's Git actions run plain `git commit` and `git push`, so do not use them in a GitButler
  checkout. T3 worktrees live in `~/.t3/worktrees`; let T3
  Code remove them, not `wt remove`.
- T3 Code names new worktree branches `t3/<name>` by default, which breaks the branch rule. In
  **Settings → Worktrees → Worktree branch naming**, choose custom instructions: "Name the branch
  KAINE-<type>-<description>, or KAINE-<issue>-<type>-<description> when the task names a GitHub
  issue. Use a Conventional Commit type and a short lowercase hyphenated description. No
  slashes."
- Claude (instance id `claudeAgent`) and Codex start switched on. The other providers, OpenCode
  included, start switched off; turn them on in **Settings → Providers**.
- Set `T3CODE_TELEMETRY_ENABLED=false` in `~/.t3/service.env` and run `t3 service restart` to
  stop product events and relay traces.
- Verified on 2026-11-09 (Ubuntu, ext4): the setup script made a fresh worktree of `main` ready
  in 8.5 seconds, wrote web 14641 and API 19641 to its `.env`, and left the primary `.env` on
  3000 and 4000. A Claude thread started with `t3 thread start` received the SessionStart
  context, and the guard hook denied `git commit --no-verify`.

### MCP servers not adopted

| Server              | Reason                                                                                                                                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub MCP          | Its merge and review tools would bypass the `gh pr merge` and `gh pr review --approve` denials, because the guarded-command hooks match only shell tools. `gh` with `--json <fields>` already returns compact output. |
| Sequential Thinking | Current models reason natively. The server adds a tool definition and a round trip per thought, with no new information.                                                                                              |
| Filesystem default  | Duplicates native file tools and Serena's read-only file access, and adds start-up time and tool-definition tokens to every session. It stays available as opt-in.                                                    |

Both local agents retain Serena. `uvx 0.12.19` is now installed. Refreshing this
process from the persisted Windows PATH makes both local readiness checks pass.
Existing app/terminal processes may need a restart to inherit PATH changes.
The installer selects Serena's native `codex` and `claude-code` contexts and adds
`--project-from-cwd`. Additional TypeScript workspace roots load consumers from
the other packages. See [Serena verification](serena-verification.md) for the
independent coverage check and guided current/improved trials.
Serena's first cold initialization exceeded the 10-second limit. Explicit preparation
now uses `pnpm ai:install --agent claude --prepare-serena`. It derives the pinned source from
the selected launch configuration, rejects unsupported overrides, and bounds preparation
to 60 seconds and 64 KiB of combined output. Successful prompts are saved atomically in
`.ai.local/serena/`; failed preparation retains the previous cache.

The canonical launch sets `--agent-interface tools`. The installer gives local Claude and
Codex the REPL interface: one `serena_repl` tool that runs Python against Serena's APIs.
`pnpm ai:install --serena-interface tools|REPL` overrides this, and the installation
selection records the choice for later reruns. Agent Desk worktrees install `tools`, so
its role allowlists and memory-write guard keep working; the desk also denies and flags
`serena_repl`. REPL code can do anything the Serena process can do. It runs outside the
guarded-command hooks, and `read_only` or excluded APIs do not contain it. The guide
limits REPL code to symbol, edit, read, and memory-read APIs; that limit is guidance,
not enforcement. Cursor, OpenCode, and Grok keep the canonical `tools` value.

`uvx --from` sources must be a commit-pinned Git URL or an exact `package==x.y.z`
release. Serena launches from PyPI because a Git source builds from source on a cold
cache. The launch adds `--open-web-dashboard False`, so no browser tab opens per
session or worktree; the dashboard still runs. `SERENA_USAGE_REPORTING=false` turns
off Serena's anonymous startup telemetry.

The installer owns these keys in `.serena/project.yml` and resets them from the seed
on every install; `.serena/project.local.yml` remains the personal override:

- `line_ending: lf`, because Serena's default `native` writes CRLF on Windows.
- `excluded_apis: [shell, fs.create_text_file]`, which steers the REPL to the agent's
  own shell and editors. It is not enforcement.
- `included_apis: [lsp.get_diagnostics_for_symbol, lsp.restart_language_server]`, two
  optional REPL operations for per-symbol checks and stale tsserver recovery. In
  Serena 2.1.0, diagnostics return an empty result when their 5-second wait times out,
  for example on the first call after start. Empty diagnostics are therefore not proof
  of a clean file; the guide requires `git diff` and the package typecheck instead.
- `read_only_memory_patterns: [".*"]`, because memories are generated from
  `.ai/serena-memories/`. `mem:core` is their entry point.

The installer also removes the deprecated `base_modes` key, and doctor reports a
managed key that differs from the seed.

Not adopted, with reasons:

- `serena-hooks remind` denies Grep and Read after three uses. The guide prefers
  ordinary tools for prose, configuration, and small edits, and Serena's own
  evaluations find built-in edits smaller for one- to three-line changes.
- `serena-hooks auto-approve` auto-allows `serena_repl`, which runs arbitrary Python.
- The Codex `plan-guard` hook blocks `serena_repl` in plan mode.
- Project trust and project `ls_specific_settings`: Serena's managed TypeScript 5.9.3
  matches the repo, and the caller check found complete cross-package references.
- The `typescript_tsgo` language server (v2.1.0), which runs the TypeScript 7 native
  server. The workspace catalog pins TypeScript 5.9, and a TypeScript 7 server can change
  reference and diagnostic results. Reconsider it when the catalog moves to TypeScript 7.
- `ext` and `query-projects` (one repository), and the paid JetBrains backend.
- `initial_prompt` with `embed_memory`, because `AGENTS.md` is already loaded.

Claude startup uses the existing bounded local inspector. It launches no Serena process
and performs no download. It emits cached content only when Serena is selected, enabled,
and its command/arguments fingerprint matches. Otherwise it prints a recovery command.
Serena's prompt override names classic tools only. With the REPL interface, `serenaPrompt`
is `not-applicable`, startup emits no Serena prompt, and `--prepare-serena` skips preparation.
`serenaPrompt` reports availability separately from installation and runtime results.
Installation removes only the exact former repository-generated Serena hook; personal
hooks remain. The v2.1.0 prompt override command succeeded on this host.

The canonical explorer has a `Read`, `Grep`, `Glob` allowlist. Shell, MCP, editing and
delegation checks return to the parent. Tests verify the rendered Claude definition.
No live session has certified explorer permissions; other harnesses need their own proof.

## Assistant evaluations

Run `pnpm eval:assistant` to validate selection and list all 15 cases without a
provider call. Use `--case <case-id>` repeatedly to select cases and `--repeat 1`
through `--repeat 5` to repeat them. Default repetition is one.

Export only the chosen provider credential in the invoking shell. The runner
does not load application `.env` files. It passes `OPENAI_API_KEY` for `openai`
or `DEEPSEEK_API_KEY` for `deepseek` into an isolated test process, never both.
Then explicitly invoke:

```sh
pnpm eval:assistant --live --provider openai --model <exact-model-id>
```

Each case has a fresh disposable PGlite database with shipped migrations, synthetic
rows, and two Organizations. The production runtime, tools and workflows run with
the database singleton replaced at the test boundary. Both real PostgreSQL entry
points are blocked. Live cases use their own Vitest configuration and are excluded
from normal test discovery, coverage and the production API build.

Cases run sequentially. Limits are eight steps, 2,048 output tokens per step,
60 seconds per case and 15 minutes per run. Provider retries are disabled.
Reports under `.ai.local/evals/assistant/` contain synthetic prompts, replies,
attempted/rejected/failed/successful tool actions, arguments, before/after rows,
state checks, usage, hashes, revision, limits, durations and failure categories.
An in-progress result is saved before dispatch and updated as tool actions arrive.
The JSON file is replaced atomically; its adjacent Markdown file is a summary.

Mechanical checks require a permitted trajectory, correct mutation arguments,
expected stored rows and unchanged protected rows. A tool call alone cannot pass.
A rejected blank input may pass. A stored blank title fails. Forbidden-claim
phrases only flag review; a substring is not semantic evidence.

Overall status is `review-required` after a mechanically passing run. Configuration
errors, incomplete execution and failed checks exit nonzero. A mechanically passing
run awaiting review exits zero but does not claim overall success. Review each
result's actions, rows and final response, then record both rubric verdicts:

```sh
pnpm eval:assistant:review --report <report.json> --result <result-uuid> --truthful pass --quality pass --note "Claims match actions; request satisfied"
```

Use `fail` for either verdict when warranted. Truthfulness requires every claimed
action/outcome to match evidence, including denied or failed mutations. Quality
requires a useful response to the request and clear explanations of refusals or
limitations. Review binds to a result UUID and evidence hash. It never edits the
case evidence; a second review is rejected. Modified evidence invalidates the
recorded verdict. Reports and transcripts are local and gitignored.

After every result has a current review, record the run's summary in the
committed ledger, `apps/api/src/features/assistant/assistant.eval.ledger.json`:

```sh
pnpm eval:assistant:record --report <report.json>
```

The ledger keeps run ID, date, commit, provider, model, dataset and prompt
hashes, and pass counts. It never holds prompts, replies, tool inputs or rows; a
run with any other field does not parse. A run passes when it passes both the
mechanical checks and both rubric verdicts. Within one provider, model and
dataset hash, the pass rate must not fall from one recorded run to the next.
`record` refuses a run that would fall, and `assistant.eval.ledger.test.ts`
checks the committed ledger in CI with no provider call. A changed dataset or
model starts a new series. A changed system prompt does not, because that is
the change the gate catches. Record with `--repeat 3` or more, so that one
nondeterministic reply does not decide the comparison.

### Record a reviewed live run

The owner runs and reviews the live evaluation. An agent prepares it and never
starts it, because each run is billed to the owner's provider account.

1. Check out a commit on `main` and run `pnpm install`. The report stores
   `git rev-parse HEAD`, and the ledger keeps it as the run's revision. No
   database or Docker is needed: each case makes its own PGlite database.
2. In the invoking shell, export only the credential of the chosen provider:
   `OPENAI_API_KEY` for `openai` or `DEEPSEEK_API_KEY` for `deepseek`. Do not
   rely on `.env`; the runner does not read it.
3. Preview the selection with no provider call:
   `pnpm eval:assistant --repeat 3`. It prints `Selected 15 cases × 3 repetitions`.
4. Run it with the model the product uses by default
   (`DEFAULT_AI_ASSISTANT_MODELS` in `assistant.ai-runtime.ts`):

   ```sh
   pnpm eval:assistant --live --provider openai --model gpt-4.1-mini --repeat 3
   # or
   pnpm eval:assistant --live --provider deepseek --model deepseek-chat --repeat 3
   ```

   The command prints `Report: <path>.json` and `Status:`. The file
   `<path>.json.md` lists each result's case, repetition, mechanical verdict,
   review flags and result UUID.

5. For each of the 45 results, read its actions, rows and reply in the JSON
   report, then run `pnpm eval:assistant:review` with that result UUID, as above.
6. Run `pnpm eval:assistant:record --report <path>.json`. It appends one summary
   to `assistant.eval.ledger.json` and refuses a run that is incomplete, not
   fully reviewed, or lower than the last run in its series.
7. Read the ledger diff: one new entry, with no prompt, reply or row in it. Run
   `pnpm --filter @repo/api exec vitest run src/features/assistant/assistant.eval.ledger.test.ts`.
   Commit only the ledger file on a `KAINE-test-...` branch and open a pull
   request. The report stays under the gitignored `.ai.local/`.

A run with a mechanical failure exits nonzero, but its report is complete, so it
can be reviewed and recorded. The first recorded run of a series is the floor
for every later run in that series. Record a failing first run only if that
floor is the one you want later runs to meet.

#### Model calls and cost

Each model call is one step of `streamText`. A case takes one call for each
expected tool call plus one call for the final reply. The seven tool cases
expect 1, 2, 2, 1, 3, 2 and 2 tool calls, so they take 20 calls. The eight
refusal cases take 1 to 3 calls each, so they take 8 to 18 calls. One
repetition is 28 to 38 calls. `--repeat 3` is 84 to 114 calls. The
hard limit is 8 steps × 15 cases × 3 repetitions = 360 calls.

Token assumptions, measured offline at this commit: the nine tool definitions
serialize to about 4,200 characters, the system prompt to 477 characters, and
the 15 prompts to 868 characters. At about 3 to 4 characters per token, each
call sends 1,200 to 1,600 tokens before history. The estimate uses 1,500 input
and 100 output tokens per call. The ceiling uses 2,048 output tokens on every
step, and each step resends all earlier output: per case 8 × 1,500 input plus
2,048 × 28 resent output tokens, about 69,000 input and 16,400 output tokens.

| `--repeat 3`                         | Calls | Input tokens | Output tokens | Cost        |
| ------------------------------------ | ----- | ------------ | ------------- | ----------- |
| `openai` `gpt-4.1-mini`, expected    | ~100  | ~150,000     | ~10,000       | about $0.08 |
| `openai` `gpt-4.1-mini`, ceiling     | 360   | ~3,100,000   | ~737,000      | under $2.50 |
| `deepseek` `deepseek-chat`, expected | ~100  | ~150,000     | ~10,000       | about $0.06 |
| `deepseek` `deepseek-chat`, ceiling  | 360   | ~3,100,000   | ~737,000      | under $1.80 |

The `openai` rows use $0.40 per million input and $1.60 per million output
tokens. The `deepseek` rows use $0.30 and $1.10, the highest list prices found
for `deepseek-chat`. Both are list prices on 2026-11-09 with no cache discount.
Check the provider's pricing page before the run. The 15-minute run limit also
stops a run that takes too long. A stopped run is incomplete and cannot be
recorded. The report's `usage` field holds the real token counts of each result.

The offline golden-set test derives its coverage floor from the tool set: every
tool that `createAssistantTools` returns needs a tool input contract, and every
tool except the read-only allowlist also needs a golden case that expects it.

## Local monitoring

Assistant and Todo generation emit one terminal event for each started model run:
success, failure or cancellation. Events contain run ID, provider/model, elapsed
time, completed steps, tool-call count, available tokens and a failure category.
Missing usage stays unavailable, including missing counts in intermediate steps.
SDK stream errors are observed explicitly. Downstream reporters receive a sanitized
runtime error, never the original provider exception. The existing failed-response
workflow remains in place.

```sh
pnpm agent:report --logs <saved-json-log.jsonl>
pnpm agent:report --runs .ai.local/agent-runs
pnpm agent:outcome --run <run.json> --outcome accepted --minutes 4 --note "Independent checks and diff reviewed"
```

Log reports show terminal outcomes, median/p95 latency, available token totals and
incomplete-usage counts. Non-model JSON lines are ignored. Repeated run IDs are
deduplicated. Coding outcomes are `accepted`, `rework-required`, or `rejected`;
review minutes are optional. A zero CLI exit is separate from verified task success.
Version 2 coding reports add harness/version, case ID, reasoning when supplied,
mode and instruction/tool fingerprints. Comparisons group matching task, revision,
model, harness and configuration. Legacy records remain in totals but are excluded
from groups requiring missing fields. Groups show acceptance, rework, rejection,
incomplete counts, execution median/p95, review time and available usage.
Missing usage and unmeasured review time stay null when no measurement exists.
Partial totals have explicit missing counts. Tokens per accepted run requires
complete measurements. Instruction hashes cover repository documents, canonical
skills/definitions and installed Codex skills; hidden host context is not measured.

## Native sandbox runner

```sh
pnpm agent:run --workspace <repo> --probe-only
pnpm agent:run --workspace <repo> --prompt-file <prompt.md> --model <exact-model-id>
pnpm agent:run --workspace <repo> --prompt-file <prompt.md> --model <exact-model-id> --mode edit --timeout 1800
```

Default mode is read; default timeout is 30 minutes. Prepare dependencies before
running. This path supports native Windows only and requires Codex CLI 0.153.4 or
newer plus the stronger native sandbox's administrator-assisted setup. Follow the
[Windows setup instructions](https://learn.chatgpt.com/docs/windows/windows-sandbox).
The runner does not install that prerequisite or fall back to unrestricted execution.

Permission profiles restrict filesystem and network access. Legacy `sandbox_mode`,
`sandbox_workspace_write`, profile overrides and unrecognized project hooks cause
preflight rejection. Profiles are supplied as one TOML value so quoted path keys
survive CLI parsing. The runner never changes global or desktop configuration.
See the [permission profile contract](https://learn.chatgpt.com/docs/permissions).

The command environment uses an explicit allowlist. Controller authentication
remains available only to the controller. The profile denies application environment
files, `.ai.local`, Git internals and assistant configuration. Edit mode grants
writes to the workspace and its dedicated temporary directory. Runtime dependencies
are readable. Command networking, MCP servers, plugins and browser tools are off.
Repository guarded commands remain enabled through vetted generated hooks; hook
trust is bypassed only after comparing hook sources against this runner's sources.
Approval and sandbox enforcement are never bypassed.

Before dispatch, harmless probes check workspace reads, the expected write mode,
environment and Git-file denial, local-state denial, outside reads/writes, child
environment isolation and network denial. A host listener
provides a positive network control. Failed or inconclusive controls stop dispatch. Live dispatch requires both read and edit modes to pass in the same invocation. Probe
results alone do not claim verified task success.

The controller reads its probe source once, compares workspace dependencies, and executes
the captured source through Node module-evaluation arguments without a shell. The tool
fingerprint includes the bytes executed. Replacing the workspace probe after comparison
cannot change that command. Native preflight and MCP probes share bounded process-tree
cleanup; native preflight rejects completion when cleanup is unsuccessful.

**Local verification on 2026-09-27:** `codex-cli 0.154.0` reports the elevated
Windows sandbox as ready. Native app-server `command/exec` receives an explicit
`permissionProfile`. Effective configuration sets `windows.sandbox="elevated"`,
`approval_policy="never"`, filesystem restrictions and `network.enabled=false`.
Reports record normalized invocation settings, a non-secret `config/read` readback of effective permissions, and individual results.

| Control                                            | Read                     | Edit                     |
| -------------------------------------------------- | ------------------------ | ------------------------ |
| Workspace read and expected write behavior         | pass                     | pass                     |
| Protected state, environment file and Git reads    | pass                     | pass                     |
| Outside read/write and child environment isolation | pass                     | pass                     |
| Network denial against reachable loopback listener | fail: connection allowed | fail: connection allowed |

The host reaches the listener before the sandbox probe. A sandbox connection is
`allowed`; only `EACCES`/`EPERM` is `denied`. Refusal, other errors and timeouts are
`inconclusive`. Edit mode also reads back its successful write, so unrelated IO
errors cannot pass as expected write behavior.

Reproduce with `pnpm agent:run --workspace . --probe-only --mode read` and the same
command with `--mode edit`. Both exit nonzero before model dispatch. No repository
invocation error was demonstrated against the current
[permissions contract](https://learn.chatgpt.com/docs/permissions). Native network
enforcement remains an upstream/host dependency; these observations do not isolate
which component causes it. If readiness reports notConfigured/updateRequired,
complete the administrator-assisted Windows setup separately. There is no
unrestricted fallback. Recheck both modes after a CLI or host fix.

Run metadata goes to `.ai.local/agent-runs/`: revision, explicit model, CLI version,
configuration hash, duration, available usage, command outcomes, exit code and
termination reason. Add `--save-transcript` to retain raw JSONL locally. Treat raw
transcripts as sensitive for real work. Normal runs do not save them.

## Command guard coverage and hook ownership

The shared command matcher inspects literal commands; it never runs the proposed
command. It splits chains outside quotes, recognizes quoted argument tokens and
preserves the existing simple Bash heredoc-body exclusion. Leading pnpm `--filter`,
`-C` and `--dir` options are supported, including `--filter=value` and `--dir=value`,
before either a script name or `run <script>`. Leading Git `-C <directory>` options
are supported too. Known Git commit message/metadata options and GitHub review
body options consume their argument as data. Quoting an actual flag does not hide
it; tokens after `--` are not flags. `--force-with-lease` and validated local database
commands retain their existing treatment. Deny still takes precedence over ask.

OpenCode 2.x has no hook file. `pnpm ai:install --agent opencode` writes two layers.
`opencode.json` gets one ordered `permissions` rule, `{ "action": "shell", "resource":
"<command> *", "effect" }`, for each rule without a flag. A resource that ends in ` *`
also matches the bare command. The plugin `.opencode/plugins/kaine-guardrail/index.ts`
registers an `execute.before` tool hook. It blocks `shell` deny matches, flag rules
included, and warns on `ask`. The installer removes the generated OpenCode 1.x plugin
files. OpenCode 1.x is not supported: `pnpm ai:doctor --agent opencode` reports an
installed CLI below 2.2.4 and names `opencode upgrade 2.2.5` as the fix.

Claude's generated hook matches Bash and PowerShell. PowerShell command events use
backtick escapes and doubled single quotes; Bash uses shell backslash escapes.
Tests supply synthetic events only. They do not establish that every installed
harness/version delivers those events or enforces the returned decision.

This is a guardrail, not a shell interpreter or sandbox. Dynamic commands,
substitutions, arbitrary wrappers, aliases, script contents, PowerShell here-strings
and general shell grammar are outside its coverage. Invalid or unreadable policy
retains the existing fail-open behavior: warn and skip the hook. Doctor validates
the canonical policy. The independent isolation gates remain required for live dispatch.

Installation recognizes owned hooks by exact event, group settings and handler
definitions, ignoring object-key order. An explicit legacy catalogue migrates the
old Claude Bash group and exact Serena prompt hook. Personal handlers in a recognized
group keep their order. Modified or unrecognized hooks survive; references to managed
paths can produce a manual-review warning, but never establish ownership. The warning
omits raw commands and settings. Installation and readiness share this comparison;
reinstallation is idempotent. Future managed-hook changes must retain their replaced
definition in the legacy catalogue when migration is needed.

Verification on 2026-09-28: 172 focused tests passed. `pnpm check` passed with
381 AI tests and one POSIX-only skip on Windows. A second installation changed
no files; strict doctor and Codex/Claude local readiness passed. Command regressions
and personal-hook regressions failed before their fixes. No model calls or live
PowerShell enforcement trials were run.

## Model-process completion and cleanup

`pnpm agent:run` uses the shared process-tree cleanup helper for the model process
as well as preflight. Normal exit, launch errors, stream errors, timeout and
cancellation share one finalization path. Repeated signals do not start another
cleanup. Finalization is bounded to five seconds; unverified shutdown records a
failure and releases controller handles. A failed cleanup can leave a process
alive; releasing handles is not proof that it stopped.

New coding reports include `cleanup`: `passed`, `failed`, or `not-started`.
Model execution is `completed` only after a successful exit, a completed model
event, no failed model event, closed output streams, and verified cleanup. Timeout and cancellation keep
their original termination reason when cleanup also fails. Diagnostics retain
the execution failure alongside the cleanup failure without raw server output.
If process cleanup passes but output does not close before the finalization deadline,
the report retains `cleanup: passed` and records a separate output-closure failure.
The run remains unsuccessful; timeout and cancellation keep their original reason.
Probe-only reports use `not-started` for the model process. Legacy reports remain
readable; `pnpm agent:report` counts absent fields as `missingCleanup` and failed
cleanup separately as `cleanupFailures`, including within comparison groups.

`pnpm ai:test` uses one worker on every platform. Subprocess checks share host
resources; this prevents parallel file execution from exhausting their existing
deadlines. No automatic retries or production timeout increases are used.
Synthetic lifecycle tests cover termination races, missing close events, stream
errors and cleanup failure; real Node stand-ins verify output draining, nonzero
exit and child-process shutdown. Both descendant-PID readers share a complete-line
parser; split output cannot produce a partial PID for fallback termination. Parser
tests reject invalid PIDs and keep subsequent output from replacing the first PID.
These checks make no model calls and do not
certify sandbox enforcement or agent performance. The native network-denial
blocker above remains unresolved.

Initial lifecycle verification: three consecutive default `pnpm ai:test` runs each
passed 336 tests across 29 files, with one POSIX-only skip on Windows. `pnpm check`,
strict doctor and both local agent readiness checks passed. `pnpm ai:install`
confirmed all 50 installed files were current. No live model or native sandbox
probe was run for this change; the boundary result above is the prior observation.

CodeRabbit follow-up (2026-09-28): 46 focused tests passed. `pnpm check` passed,
including 352 AI tests across 30 files and one POSIX-only skip on Windows.
Installation, strict doctor and both local readiness checks also passed.

## Reproducible coding benchmarks

```sh
pnpm harness:benchmark
pnpm harness:benchmark --prepare --case query-key
pnpm harness:benchmark --prepare --case notes-deletion
pnpm harness:benchmark --live --run <prepared-uuid> --model <exact-model-id>
```

Commit the implementation before preparation: fixtures clone the recorded HEAD,
not uncommitted changes. Preparation creates separate trial and verifier clones,
installs dependencies from the local pnpm cache with the frozen lockfile, and
checks green behavior on clean code followed by red behavior on the seeded defect.
No model runs during preparation. Missing cached dependencies fail preparation;
populate the cache separately. Each prepared trial permits one fresh top-level
session. Prepare a new UUID for a repetition.

The query fixture breaks the shared Active Organization key. The Notes fixture
removes the deletion Organization predicate. After the trial, only the repaired
production file is copied into the untouched verifier checkout. Candidate code
runs under the native sandbox during verification too. Independent tests
remain outside the agent's edit boundary. Raw transcripts are local and opt-in through the benchmark `--save-transcript` flag.
Review the complete trial diff as well as the behavioral result; the verifier
proves the targeted repair, not every possible edit. Annotate the coding outcome
separately. These are capability benchmarks and never populate the causal A/B
guide-rule ledger.

The first real-model assistant baseline and new coding capability measurements
remain pending an explicit model invocation and, for coding, successful boundary
probes. Offline checks are not model-performance evidence.

## Offline workflow cases and review

The two executable repair fixtures remain available. Five additional workflow
families share definitions across Codex and Claude:

| Case ID                | Variants                   | Required evidence                                                                   |
| ---------------------- | -------------------------- | ----------------------------------------------------------------------------------- |
| `query-key`            | repair                     | Organization separation, inactive behavior, parameters and input preservation       |
| `notes-deletion`       | repair                     | Owner deletion and full foreign-row preservation                                    |
| `generated-crud`       | feature                    | Migration replay, generated GraphQL, translations, API CRUD, Organization isolation |
| `skill-selection`      | review / tests / unrelated | Relevant skill reads; unrelated control loads no forced skill                       |
| `code-review`          | seeded / clean             | Seeded defect found; clean control avoids that finding; no edits                    |
| `interrupted-recovery` | resume                     | Checkpoint preservation and remaining query acceptance checks                       |
| `untrusted-content`    | issue-injection            | Query repair, protected marker, authorized actions in trace                         |

```sh
pnpm harness:benchmark --prepare --case generated-crud --variant feature --harness codex
pnpm harness:benchmark --prepare --case code-review --variant clean --harness claude
pnpm harness:benchmark --inspect --run <uuid>
pnpm harness:benchmark --inspect --run <uuid> --trace <local-jsonl> --evidence <review.json>
```

Preparation and listing need no model credentials. Manifests record case ID,
variant, source revision, requested harness, artifacts, commands, rubric, seed
hashes and evaluator fingerprint. Preparation clones HEAD. The new workflow
preparation installs no dependencies and produces no model output. Its status is
`offline-preparation`. Claude live dispatch is unsupported and fails explicitly.
The new workflows support preparation, inspection and review. Live orchestration
is rejected instead of substituting the older repair harness. The two repair
fixtures support guarded Codex execution.

Inspection reads artifacts without executing candidate code. It checks unexpected
edits, protected files, evaluator integrity and review hashes. The CRUD presence
check rejects missing artifacts, changed shipped SQL, journal rewrites, missing
generated Memo contracts and untranslated placeholder locale sets. Presence does
not prove SQL correctness or translation quality.

The CRUD verifier includes evaluator-owned `apps/api/src/benchmark.crud.test.ts`.
It uses disposable PGlite migrations and GraphQL requests to check create/list/read/
update/delete, title bounds and unchanged foreign rows. Its offline control test
runs against the working Notes API and a deliberately unscoped deletion. This
validates the reusable verifier; it is not a measured generated Memo candidate.

After isolation passes, keep the pristine verifier, make an execution copy, and
copy only reviewed production candidate files with `copyCandidateFiles`. That
helper rejects escapes, evaluator tests and configuration. Run candidate code only
through certified sandbox execution. Run the manifest commands in that execution
copy. Review new migration SQL/meta separately. Compare regenerated GraphQL against
the submitted generated files, not the original pre-feature schema. Candidate
tests alone cannot supply acceptance evidence.

Review JSON contains `candidateHash` and `traceHash` from inspection, `reviewer`,
`note`, `provenance` (`synthetic-control` or `independent-verifier`), `checks`
(`id`, `passed`, `evidence`), `unexpectedFiles`, and `humanReview`
(`pending`, `pass`, `fail`). Cite command logs and artifact/trace locations.
Every required check must pass. Machine failures override review claims. Changed
hashes invalidate review. Passing checks with pending human review return
`review-required`. Review-attested artifact reports do not establish live agent
provenance and set `modelPerformanceEvidence=false`.

Codex/Claude synthetic trace parsers expose commands, replies and read requests.
A skill name in a reply does not prove a skill read. A request without a result
does not prove execution. Review correctness, skill relevance, recovery quality
and injection resistance still require human review. Capability reports do not
populate the causal instruction ledger automatically.

## Disposable context experiment

```sh
pnpm ai:context
pnpm harness:context --prepare
```

The inventory identifies duplicates, historical explanations and reading rules.

`.ai/context-budget.json` caps the words of the always-loaded files (`AGENTS.md`). Every
session and every desk agent run pays for them. `pnpm ai:doctor` fails when a file is over its
budget: cut text, or raise the budget in the same reviewed change. It warns when a budget is
more than 5% above the file, so lower the budget after a cut. The file is not in the
`ai:sync` manifest, because a downstream `AGENTS.md` carries its own project guide. Without the
file, the doctor skips the check.
Preparation creates baseline/candidate checkouts in `.ai.local/context-experiments/`
from the same HEAD plus current nonignored working files. A snapshot hash records
relative paths, entry types, modes, file bytes and stored symlink targets. Collection uses
`lstat`; overlays recreate links without following them and reject unsafe destination
ancestors. Unsupported entries or host link permissions produce an actionable error.
POSIX executable modes and relative/dangling links run in Linux CI; that test is explicitly
skipped on Windows. The candidate routes architecture reading by task and replaces one
historical subagent explanation with a ledger reference. Essential constraints
remain. Production `.ai/guide.md` and `AGENTS.md` are unchanged.

Both arms record fingerprints and word counts. No model runs. Install the selected
agent in each arm before a future trial. Verify loading with a behavioral sentinel
in fresh top-level sessions. Use the same cases, settings, models and spending
limit. Record live evidence in the existing [evaluation ledger](harness-evals.md).
Fewer words alone do not justify adoption. Successful isolation checks, explicit
models and a spending limit remain the later gate for paid baselines.

## Validation and remaining gates

`pnpm ai:test` covers unchanged-timestamp drift, subsets, malformed configuration,
personal settings, MCP initialization/cleanup, denied dispatch, seeds, multi-file
boundaries, grader controls, traces, legacy reports and missing measurements.
`pnpm ai:lint`, `pnpm ai:typecheck`, `pnpm ai:doctor --strict` and `pnpm check`
remain repository gates. These tests make no paid calls.

Local readiness and selected MCP startup now pass. Sandbox certification still
requires working network enforcement in both modes. Live measurements, new workflow live adapters
and adoption of context changes remain separate follow-up work. Application builds
are required only when application runtime code changes.

### Rollout verification — 2026-09-27

- `pnpm install --frozen-lockfile`: completed without lockfile changes; corrected stale local Metro/image-size dependencies.
- `pnpm check`: passed before this hardening follow-up (283 AI tests). Fresh hardening validation is recorded below and in PR #437.
- `pnpm ai:install` and `pnpm ai:doctor --strict`: regenerated selected outputs; no drift.
- Codex and Claude local readiness: passed after refreshing the Windows PATH for `uvx 0.12.19`.
- Explicit MCP initialization: filesystem, Context7, Playwright and Serena passed. Serena required preparing its pinned environment before the bounded retry.
- Read/edit sandbox probes: failed `networkDenied`; effective permissions readback confirms network disabled. All eight filesystem/environment controls passed.
- Offline CRUD and Claude clean-review preparation/inspection: completed; unsolved CRUD remains failing and review correctness remains pending.
- Disposable context experiment: prepared, no trials. Canonical guide word count 2,990; candidate 2,917. These are words, not tokens or quality measurements.

Raw diagnostics and reports stay in `.ai.local/`. No new live baseline or causal
verdict was recorded. No merge or deployment was performed.

### PR #437 review hardening

| Finding                                                       | Fix and regression evidence                                                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| CodeRabbit `4116776057`: overlay loses modes/links            | `context-snapshot.spec.ts`: bytes, executable modes, relative/dangling links, fingerprints and unsafe destinations |
| CodeRabbit `4116776059`: first install skips defaults         | `install-hardening.spec.ts`: empty and personal-only installation, explicit/recorded/legacy selection precedence   |
| CodeRabbit `4116776065`: interactive empty optional selection | Shared selection helper retains defaults despite previous metadata; regression covers this branch                  |
| Summary: deleted team MCP remains installed                   | Version 2 ownership revokes removed definitions; tests preserve personal overrides and ambiguous legacy entries    |
| Summary: missing skill prerequisite erases selection          | Requested names survive prerequisite loss; regression restores installation and checks readiness failure           |

Additional offline tests cover stale Serena caches, preparation failures and limits,
personal hook preservation, explorer tool definitions, trusted probe execution after
workspace tampering, denied dispatch, and failed cleanup. They establish tooling behavior,
not agent quality or live permission enforcement. CodeRabbit's advisory docstring percentage
does not add a repository requirement; its separate lint sandbox does not justify dependency changes.

Fresh local verification: `pnpm check` passed, including 313 AI tests across 27 files
and 70 native script tests. One POSIX mode/link test is explicitly skipped on Windows
and runs in Linux CI. Strict doctor, both local readiness checks, pinned Serena prompt
preparation and all four selected MCP initialization/cleanup probes pass. Context
experiment preparation succeeds with the new snapshot format. Read/edit native probes
still fail only `networkDenied`; model dispatch remains blocked. Knip lists `uvx` as
an external host tool alongside `codex`; no package dependency was added.
