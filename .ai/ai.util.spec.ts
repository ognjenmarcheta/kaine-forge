import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  checkContextBudget,
  checkSerenaProjectSemantics,
  claudePermissionEntries,
  opencodePermissionEntries,
  computeAgentDefinitionDrift,
  discoverAgentDefinitions,
  discoverSkills,
  KAINE_PREFIX,
  lintAgentDefinitionsDir,
  lintContextSource,
  lintDomainKnowledgeArtifacts,
  lintGuideSkillList,
  lintReviewSource,
  managedNamePredicate,
  missingEnvVarsForMcpServers,
  mergeMcpSources,
  parseAgentDefinitionFile,
  parseSkillFile,
  publicMcpServer,
  referencedEnvVars,
  readPermissionsSource,
  renderAgentDoc,
  renderClaudeAgentDefinition,
  renderClaudeImport,
  renderClaudeSettings,
  renderCodexConfig,
  renderCursorRulesFile,
  renderCursorSkill,
  renderGrokAgentDefinition,
  renderGrokConfig,
  renderGrokPreToolUseHook,
  renderGrokSessionStartHook,
  renderGuardedCommandsSection,
  renderMcpJson,
  renderOpencodeAgentDefinition,
  renderOpencodeConfig,
  renderOpencodeSkill,
  renderReviewDoc,
  renderSerenaMemory,
  renderSerenaProject,
  resolveInstallMcpSource,
  REVIEW_REQUIRED_HEADINGS,
  REVIEW_SRC,
  shouldFailDoctor
} from "./ai.util";

const kaineSource = (dir: string) => [{ dir, prefix: KAINE_PREFIX }];

const skillDef = (name: string): string =>
  `---\nname: ${name}\ndescription: Does ${name} things.\n---\n\nBody.\n`;

const agentDef = (
  name: string,
  description = "Does agent things.",
  body = "System prompt."
): string =>
  [
    "---",
    `name: ${name}`,
    `description: ${description}`,
    "model: inherit",
    "---",
    "",
    body,
    ""
  ].join("\n");

const baseFrontmatter = (extra: string): string =>
  ["---", "name: kaine-foo", "description: Does foo.", extra, "---", "", "Body."].join("\n");

describe("lintGuideSkillList", () => {
  const guide = "# Guide\nUse skills when they match the task:\n<!-- kaine:skills-index -->";
  it("discovers new skills without manually editing the guide", () => {
    expect(lintGuideSkillList(guide, ["kaine-alpha", "kaine-beta", "kaine-new"])).toEqual([]);
  });
  it("rejects missing and duplicate placeholders and duplicate metadata", () => {
    expect(lintGuideSkillList("# Guide", [])).toHaveLength(1);
    expect(lintGuideSkillList(guide + "\n<!-- kaine:skills-index -->", [])).toHaveLength(1);
    expect(lintGuideSkillList(guide, ["kaine-alpha", "kaine-alpha"])).toHaveLength(1);
  });
  it("rejects a second manual index", () => {
    expect(
      lintGuideSkillList(guide + "\n- `kaine-alpha`: description", ["kaine-alpha"])
    ).toHaveLength(1);
  });
});

describe("parseSkillFile", () => {
  it("parses minimal valid frontmatter", () => {
    const skill = parseSkillFile(
      "kaine-foo",
      "---\nname: kaine-foo\ndescription: Does foo.\n---\n\nBody.\n"
    );
    expect(skill.name).toBe("kaine-foo");
    expect(skill.description).toBe("Does foo.");
    expect(skill.agents).toEqual(["claude", "codex", "cursor", "opencode", "grok"]);
    expect(skill.isDefault).toBe(true);
    expect(skill.requiresEnv).toEqual([]);
    expect(skill.argumentHint).toBe("");
    expect(skill.model).toBeUndefined();
    expect(skill.effort).toBeUndefined();
    expect(skill.disableModelInvocation).toBeUndefined();
    expect(skill.body).toBe("Body.\n");
  });

  it("parses model, effort, disable-model-invocation", () => {
    const skill = parseSkillFile(
      "kaine-foo",
      baseFrontmatter("model: claude-sonnet-4-5\neffort: high\ndisable-model-invocation: true")
    );
    expect(skill.model).toBe("claude-sonnet-4-5");
    expect(skill.effort).toBe("high");
    expect(skill.disableModelInvocation).toBe(true);
  });

  it("rejects an invalid effort value", () => {
    expect(() => parseSkillFile("kaine-foo", baseFrontmatter("effort: extreme"))).toThrow(
      /'effort' must be one of/
    );
  });

  it("parses requires-env as YAML list", () => {
    const skill = parseSkillFile(
      "kaine-foo",
      baseFrontmatter("requires-env:\n  - JIRA_API_TOKEN\n  - JIRA_USERNAME")
    );
    expect(skill.requiresEnv).toEqual(["JIRA_API_TOKEN", "JIRA_USERNAME"]);
  });

  it("parses requires-env as comma-separated string", () => {
    const skill = parseSkillFile(
      "kaine-foo",
      baseFrontmatter("requires-env: JIRA_API_TOKEN, JIRA_USERNAME")
    );
    expect(skill.requiresEnv).toEqual(["JIRA_API_TOKEN", "JIRA_USERNAME"]);
  });

  it("parses agents as YAML list and rejects unknown values", () => {
    const skill = parseSkillFile("kaine-foo", baseFrontmatter("agents: [claude, codex]"));
    expect(skill.agents).toEqual(["claude", "codex"]);
    expect(() => parseSkillFile("kaine-foo", baseFrontmatter("agents: [claude, gemini]"))).toThrow(
      /unknown agent 'gemini'/
    );
  });

  it("default false marks the skill opt-in", () => {
    const skill = parseSkillFile("kaine-foo", baseFrontmatter("default: false"));
    expect(skill.isDefault).toBe(false);
  });

  it("errors when frontmatter is missing", () => {
    expect(() => parseSkillFile("kaine-foo", "no frontmatter here")).toThrow(
      /missing YAML frontmatter/
    );
  });

  it("errors when name in frontmatter does not match filename", () => {
    expect(() =>
      parseSkillFile("kaine-foo", "---\nname: kaine-bar\ndescription: x\n---\n\nBody.")
    ).toThrow(/does not match file name/);
  });

  it("errors when required fields are missing", () => {
    expect(() => parseSkillFile("kaine-foo", "---\ndescription: x\n---\n\nBody.")).toThrow(
      /frontmatter missing 'name'/
    );
    expect(() => parseSkillFile("kaine-foo", "---\nname: kaine-foo\n---\n\nBody.")).toThrow(
      /frontmatter missing 'description'/
    );
  });

  it("rejects whitespace inside requires-env values", () => {
    expect(() => parseSkillFile("kaine-foo", baseFrontmatter("requires-env: FOO BAR"))).toThrow(
      /whitespace/
    );
    expect(() =>
      parseSkillFile("kaine-foo", baseFrontmatter('requires-env:\n  - "FOO BAR"'))
    ).toThrow(/whitespace/);
  });

  it("parses files with Windows CRLF line endings", () => {
    const crlf = "---\r\nname: kaine-foo\r\ndescription: Does foo.\r\n---\r\n\r\nBody.\r\n";
    const skill = parseSkillFile("kaine-foo", crlf);
    expect(skill.name).toBe("kaine-foo");
    expect(skill.body.trim()).toBe("Body.");
  });
});

describe("renderers", () => {
  const skill = parseSkillFile(
    "kaine-foo",
    baseFrontmatter("model: claude-sonnet-4-5\nargument-hint: <ticket>")
  );

  it("renderCursorSkill keeps frontmatter verbatim", () => {
    const output = renderCursorSkill(skill);
    expect(output).toContain("model: claude-sonnet-4-5");
    expect(output).toContain("argument-hint: <ticket>");
    expect(output).toContain("GENERATED FILE");
  });

  it("renderOpencodeSkill strips to name and description", () => {
    const output = renderOpencodeSkill(skill);
    expect(output).toContain("name: kaine-foo");
    expect(output).toContain("description: Does foo.");
    expect(output).not.toContain("model:");
    expect(output).not.toContain("argument-hint:");
  });
});

describe("renderCursorRulesFile", () => {
  it("inserts the generated marker after frontmatter", () => {
    const result = renderCursorRulesFile("---\ndescription: x\n---\n\nBody.\n");
    expect(result).toBe(
      "---\ndescription: x\n---\n<!-- GENERATED FILE. Do not edit directly. Run: pnpm ai:install -->\n\nBody.\n"
    );
  });

  it("throws when frontmatter is missing", () => {
    expect(() => renderCursorRulesFile("no frontmatter")).toThrow(/missing YAML frontmatter/);
  });
});

describe("renderAgentDoc", () => {
  it("fills the existing skill index location once and preserves surrounding rules", () => {
    const output = renderAgentDoc("# Guide\n\nHello.\n<!-- kaine:skills-index -->\nKeep rules.", [
      parseSkillFile("kaine-foo", "---\nname: kaine-foo\ndescription: Does foo.\n---\n\nBody.")
    ]);
    expect(output).toContain("# Guide");
    expect(output).not.toContain("## Generated Skills Index");
    expect(output.match(/- `kaine-foo`:/g)).toHaveLength(1);
    expect(output).toContain("Keep rules.");
    expect(output).toContain("## Guarded Commands");
    expect(output).toContain("- `kaine-foo`: Does foo.");
  });

  it("places the project guide after the upstream rules and changes nothing without one", () => {
    const guide = "# Guide\n\nUpstream rule.\n<!-- kaine:skills-index -->\n";
    const withProject = renderAgentDoc(guide, [], "## Project rules\n\nAcme rule.\n");

    expect(withProject.indexOf("Upstream rule.")).toBeLessThan(withProject.indexOf("Acme rule."));
    expect(withProject.indexOf("Acme rule.")).toBeLessThan(
      withProject.indexOf("## Guarded Commands")
    );
    expect(renderAgentDoc(guide, [], null)).toBe(renderAgentDoc(guide, [], "  \n"));
    expect(renderAgentDoc(guide, [], null)).not.toContain("Acme rule.");
  });

  it("renders the Claude import file", () => {
    expect(renderClaudeImport()).toBe("@AGENTS.md\n");
  });
});

describe("serena renderers", () => {
  it("renders the Serena project with the generated header", () => {
    expect(renderSerenaProject("project: true\n")).toBe(
      "# GENERATED FILE. Do not edit directly. Run: pnpm ai:install\n\nproject: true\n"
    );
  });

  it("renders Serena memories with the generated header", () => {
    expect(renderSerenaMemory("# Memory\n")).toBe(
      "<!-- GENERATED FILE. Do not edit directly. Run: pnpm ai:install -->\n\n# Memory\n"
    );
  });
});

describe("checkSerenaProjectSemantics", () => {
  const seed = ['project_name: "kaine-forge"', "language_servers:", "  - typescript", ""].join(
    "\n"
  );

  it("accepts a Serena-migrated file that keeps the seeded semantics", () => {
    const migrated = [
      "ignore_all_files_in_gitignore: true",
      "project_name: kaine-forge",
      "language_servers:",
      "- typescript",
      "added_modes:",
      "activation_command_timeout: 180.0",
      ""
    ].join("\n");
    expect(checkSerenaProjectSemantics(seed, migrated)).toEqual([]);
  });

  it("accepts the legacy languages key", () => {
    const legacy = ['project_name: "kaine-forge"', "languages:", "  - typescript", ""].join("\n");
    expect(checkSerenaProjectSemantics(seed, legacy)).toEqual([]);
  });

  it("flags a project_name mismatch", () => {
    const renamed = ['project_name: "other"', "language_servers:", "  - typescript", ""].join("\n");
    expect(checkSerenaProjectSemantics(seed, renamed)).toEqual([
      'project_name is not "kaine-forge"'
    ]);
  });

  it("flags a missing language server", () => {
    const noLanguages = ['project_name: "kaine-forge"', "language_servers: []", ""].join("\n");
    expect(checkSerenaProjectSemantics(seed, noLanguages)).toEqual([
      'language server "typescript" is not configured'
    ]);
  });

  it("flags invalid YAML", () => {
    expect(checkSerenaProjectSemantics(seed, "a: [unclosed")).toEqual(["file is not valid YAML"]);
  });
});

describe("shouldFailDoctor", () => {
  it("fails on lint errors regardless of strict mode", () => {
    expect(shouldFailDoctor({ lintErrorCount: 1, strictDriftCount: 0, strict: false })).toBe(true);
    expect(shouldFailDoctor({ lintErrorCount: 1, strictDriftCount: 0, strict: true })).toBe(true);
  });

  it("fails on tracked drift only under strict mode", () => {
    expect(shouldFailDoctor({ lintErrorCount: 0, strictDriftCount: 2, strict: true })).toBe(true);
    expect(shouldFailDoctor({ lintErrorCount: 0, strictDriftCount: 2, strict: false })).toBe(false);
  });

  it("passes when nothing is wrong", () => {
    expect(shouldFailDoctor({ lintErrorCount: 0, strictDriftCount: 0, strict: true })).toBe(false);
  });
});

describe("renderReviewDoc", () => {
  it("wraps the source with the HTML generated-file notice", () => {
    expect(renderReviewDoc("# Review\n\nBody.", null)).toBe(
      "<!-- GENERATED FILE. Do not edit directly. Run: pnpm ai:install -->\n\n# Review\n\nBody.\n"
    );
  });

  it("appends the project review checklist after the upstream checklist", () => {
    expect(renderReviewDoc("## Correctness\n\n- x\n", "## Acme\n\n- y\n")).toBe(
      "<!-- GENERATED FILE. Do not edit directly. Run: pnpm ai:install -->\n\n## Correctness\n\n- x\n\n## Acme\n\n- y\n"
    );
  });

  it("trims surrounding whitespace on the source body", () => {
    expect(renderReviewDoc("\n\n## Correctness\n\n- x\n\n", null)).toContain(
      "## Correctness\n\n- x\n"
    );
    expect(renderReviewDoc("\n\n## Correctness\n\n- x\n\n", null).startsWith("<!--")).toBe(true);
  });
});

describe("REVIEW_REQUIRED_HEADINGS", () => {
  it("matches the section headings of the canonical review source in order", () => {
    const headings = [...readFileSync(REVIEW_SRC, "utf8").matchAll(/^## (.+)$/gm)].map(
      (match) => match[1]
    );

    expect([...REVIEW_REQUIRED_HEADINGS]).toEqual(headings);
  });
});

const fullReview = [
  "# Review Checklist",
  "",
  ...REVIEW_REQUIRED_HEADINGS.flatMap((h) => [`## ${h}`, "", "- rule", ""]),
  ""
].join("\n");

describe("lintReviewSource", () => {
  it("errors when the source is missing", () => {
    const issues = lintReviewSource(null);
    expect(issues.some((i) => i.level === "error" && i.message.includes("missing"))).toBe(true);
  });

  it("errors when a required heading is absent", () => {
    const issues = lintReviewSource("# Review\n\n## Correctness\n\n- x\n");
    expect(issues.some((i) => i.message.includes("Security, Auth & Tenancy"))).toBe(true);
  });

  it("does not accept a longer heading for a required one", () => {
    const longer = fullReview.replace("## Scope\n", "## Scope and boundaries\n");
    expect(lintReviewSource(longer).map((issue) => issue.message)).toEqual([
      "review source missing required heading '## Scope'"
    ]);
  });

  it("passes a complete checklist", () => {
    expect(lintReviewSource(fullReview)).toEqual([]);
  });
});

describe("lintContextSource", () => {
  it("errors when CONTEXT is missing", () => {
    expect(lintContextSource(null).length).toBeGreaterThan(0);
  });

  it("errors when Language, Relationships, or Example dialogue is missing", () => {
    const issues = lintContextSource("# Context\n\n## Language\n\n");
    expect(issues.some((i) => i.message.includes("Relationships"))).toBe(true);
  });

  it("passes a minimal valid CONTEXT shape", () => {
    const content = [
      "# Context",
      "",
      "## Language",
      "",
      "**Org**:",
      "",
      "## Relationships",
      "",
      "- A relates to B.",
      "",
      "## Example dialogue",
      "",
      "> example",
      ""
    ].join("\n");
    expect(lintContextSource(content)).toEqual([]);
  });
});

describe("lintDomainKnowledgeArtifacts", () => {
  const base = {
    reviewContent: fullReview,
    contextContent: [
      "# C",
      "",
      "## Language",
      "",
      "x",
      "",
      "## Relationships",
      "",
      "y",
      "",
      "## Example dialogue",
      "",
      "z"
    ].join("\n"),
    skillNames: ["kaine-encode-knowledge", "kaine-review", "kaine-sync-docs"],
    kaineReviewBody: "Apply the checklist in `REVIEW.md` (installed from `.ai/review.md`).",
    contributingContent: "## Day-one agent ramp\n\nSee `docs/agents/day-one.md`.\n",
    dayOneExists: true,
    serenaMemoryNames: [
      "core.md",
      "architecture_patterns.md",
      "coding_standards.md",
      "domain_overview.md",
      "environment_setup.md",
      "project_overview.md",
      "quality_expectations.md",
      "suggested_commands.md",
      "task_completion_checklist.md"
    ]
  };

  it("errors when kaine-encode-knowledge is missing from skills", () => {
    const issues = lintDomainKnowledgeArtifacts({
      ...base,
      skillNames: ["kaine-review"]
    });
    expect(issues.some((i) => i.message.includes("kaine-encode-knowledge"))).toBe(true);
  });

  it("errors when kaine-review does not reference REVIEW", () => {
    const issues = lintDomainKnowledgeArtifacts({
      ...base,
      kaineReviewBody: "Review the diff only."
    });
    expect(issues.some((i) => i.message.toLowerCase().includes("review"))).toBe(true);
  });

  it("errors when day-one doc is missing or CONTRIBUTING lacks the ramp section", () => {
    expect(
      lintDomainKnowledgeArtifacts({ ...base, dayOneExists: false }).some((i) =>
        i.message.includes("day-one")
      )
    ).toBe(true);
    expect(
      lintDomainKnowledgeArtifacts({
        ...base,
        contributingContent: "# Contributing\n\nNo ramp.\n"
      }).some((i) => i.message.includes("Day-one") || i.message.includes("day-one"))
    ).toBe(true);
  });

  it("errors when a required Serena memory is missing", () => {
    const issues = lintDomainKnowledgeArtifacts({
      ...base,
      serenaMemoryNames: ["project_overview.md"]
    });
    expect(issues.some((i) => i.message.includes("architecture_patterns"))).toBe(true);
  });

  it("passes a complete artifact set", () => {
    expect(lintDomainKnowledgeArtifacts(base)).toEqual([]);
  });
});

describe("renderMcpJson", () => {
  it("emits the generated marker and the source", () => {
    const json = renderMcpJson(
      {
        mcpServers: { foo: { command: "foo-bin" } }
      },
      "claude"
    );
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed._generated).toMatch(/GENERATED FILE/);
    expect(parsed.mcpServers).toEqual({ foo: { command: "foo-bin" } });
  });
});

describe("renderCodexConfig", () => {
  it("emits TOML sections for each server with env subsection", () => {
    const toml = renderCodexConfig({
      mcpServers: {
        foo: {
          command: "foo-bin",
          args: ["--flag"],
          env: { TOKEN: "abc" }
        }
      }
    });
    expect(toml).toContain("[mcp_servers.foo]");
    expect(toml).toContain('command = "foo-bin"');
    expect(toml).toContain('args = ["--flag"]');
    expect(toml).toContain("[mcp_servers.foo.env]");
    expect(toml).toContain('TOKEN = "abc"');
  });

  it("emits valid TOML for server names with hyphens", () => {
    const toml = renderCodexConfig({
      mcpServers: {
        "mcp-atlassian": {
          command: "uvx",
          args: ["mcp-atlassian"],
          env: { TOKEN: "abc" }
        }
      }
    });
    expect(toml).toContain("[mcp_servers.mcp-atlassian]");
    expect(toml).toContain("[mcp_servers.mcp-atlassian.env]");
  });

  it("installs the Codex SessionStart hook", () => {
    const toml = renderCodexConfig({
      mcpServers: { foo: { command: "foo-bin" } }
    });
    expect(toml).toContain("[features]");
    expect(toml).toContain("\nhooks = true");
    expect(toml).not.toContain("codex_hooks = true");
    expect(toml).toContain("[[hooks.SessionStart]]");
    expect(toml).toContain('matcher = "startup|resume"');
    expect(toml).toContain("[[hooks.SessionStart.hooks]]");
    expect(toml).toContain('type = "command"');
    expect(toml).toContain(
      'command = "node \\"$(git rev-parse --show-toplevel)/.ai/hooks/session-start.mjs\\" --agent codex"'
    );
  });
});

describe("renderGrokConfig", () => {
  it("emits TOML MCP sections without Codex hooks", () => {
    const toml = renderGrokConfig({
      mcpServers: {
        foo: {
          command: "foo-bin",
          args: ["--flag"],
          env: { TOKEN: "abc" }
        }
      }
    });
    expect(toml).toContain("GENERATED FILE");
    expect(toml).toContain("[mcp_servers.foo]");
    expect(toml).toContain('command = "foo-bin"');
    expect(toml).toContain('args = ["--flag"]');
    expect(toml).toContain("[mcp_servers.foo.env]");
    expect(toml).toContain('TOKEN = "abc"');
    expect(toml).not.toContain("[features]");
    expect(toml).not.toContain("hooks = true");
    expect(toml).not.toContain("[[hooks.SessionStart]]");
  });

  it("emits valid TOML for server names with hyphens", () => {
    const toml = renderGrokConfig({
      mcpServers: {
        "mcp-atlassian": {
          command: "uvx",
          args: ["mcp-atlassian"],
          env: { TOKEN: "abc" }
        }
      }
    });
    expect(toml).toContain("[mcp_servers.mcp-atlassian]");
    expect(toml).toContain("[mcp_servers.mcp-atlassian.env]");
  });
});

describe("renderGrokSessionStartHook", () => {
  it("installs the Grok SessionStart AI context hook", () => {
    const parsed = JSON.parse(renderGrokSessionStartHook()) as {
      hooks: {
        SessionStart: Array<{
          matcher?: string;
          hooks: Array<{ type: string; command: string; statusMessage?: string }>;
        }>;
      };
    };

    expect(parsed.hooks.SessionStart).toHaveLength(1);
    expect(parsed.hooks.SessionStart[0]).toEqual({
      hooks: [
        {
          type: "command",
          command:
            'node "$(git rev-parse --show-toplevel)/.ai/hooks/session-start.mjs" --agent grok',
          statusMessage: "Loading Kaine Forge AI context"
        }
      ]
    });
    expect(parsed.hooks.SessionStart[0]).not.toHaveProperty("matcher");
  });
});

describe("renderClaudeSettings", () => {
  it("auto-allows read-only MCP lookups but keeps code-running and browser tools prompted", () => {
    const { permissions } = JSON.parse(renderClaudeSettings()) as {
      permissions: { allow: string[] };
    };

    expect(permissions.allow).toEqual(
      expect.arrayContaining([
        "mcp__context7__query-docs",
        "mcp__better-auth__search_docs",
        "mcp__serena__initial_instructions",
        "mcp__gitbutler__gitbutler_workspace"
      ])
    );
    // Wildcards, whole servers, code execution, memory writes, pull request changes, and
    // browser servers stay prompted.
    const prompted =
      /\*|^mcp__(?:(?!__).)+$|serena_repl|(write|edit|delete|rename)_memory|mark_review_ready|^mcp__(?!context7__|better-auth__|serena__|gitbutler__)/;
    expect(permissions.allow.filter((rule) => prompted.test(rule))).toEqual([]);
  });

  it("installs only local AI context SessionStart hooks", () => {
    const settings = JSON.parse(renderClaudeSettings()) as {
      hooks: {
        SessionStart: Array<{
          matcher?: string;
          hooks: Array<{ type: string; command: string; statusMessage?: string }>;
        }>;
      };
    };

    expect(settings.hooks.SessionStart).toHaveLength(1);
    expect(JSON.stringify(settings)).not.toMatch(/uvx|git\+|npx/);
    expect(settings.hooks.SessionStart[0]).toEqual({
      matcher: "startup|resume",
      hooks: [
        {
          type: "command",
          command:
            'node "$(git rev-parse --show-toplevel)/.ai/hooks/session-start.mjs" --agent claude',
          statusMessage: "Loading Kaine Forge AI context"
        }
      ]
    });
  });
});

describe("publicMcpServer", () => {
  it("drops private fields like default and agents", () => {
    const result = publicMcpServer({
      command: "foo-bin",
      args: ["--x"],
      env: { TOKEN: "abc" },
      default: false,
      agents: ["claude"]
    });
    expect(result).toEqual({
      command: "foo-bin",
      args: ["--x"],
      env: { TOKEN: "abc" }
    });
  });
});

describe("referencedEnvVars", () => {
  it("extracts variable placeholders", () => {
    expect(referencedEnvVars("use ${TOKEN} and ${URL:-https://example.com}")).toEqual([
      "TOKEN",
      "URL"
    ]);
  });

  it("returns an empty array when no placeholders are present", () => {
    expect(referencedEnvVars("plain text")).toEqual([]);
  });
});

describe("renderOpencodeConfig", () => {
  it("emits opencode config with local command arrays", () => {
    const json = renderOpencodeConfig({
      mcpServers: {
        foo: { command: "foo-bin", args: ["--flag"] },
        bar: { command: "bar-bin", env: { KEY: "value" } }
      }
    });
    const parsed = JSON.parse(json) as {
      $schema: string;
      mcp: { servers: Record<string, unknown> };
    };
    expect(parsed.$schema).toBe("https://opencode.ai/config.json");
    expect(parsed.mcp.servers.foo).toEqual({
      type: "local",
      command: ["foo-bin", "--flag"],
      disabled: false,
      timeout: { catalog: 30000 }
    });
    expect(parsed.mcp.servers.bar).toEqual({
      type: "local",
      command: ["bar-bin"],
      disabled: false,
      timeout: { catalog: 30000 },
      environment: { KEY: "value" }
    });
  });

  it("enforces the guarded-command policy through native shell permissions", () => {
    const parsed = JSON.parse(renderOpencodeConfig({ mcpServers: {} })) as {
      permissions: Array<{ action: string; resource: string; effect: string }>;
    };
    const { permissions } = parsed;

    expect(permissions).toContainEqual({
      action: "shell",
      resource: "pnpm db:push *",
      effect: "deny"
    });
    expect(permissions).toContainEqual({
      action: "shell",
      resource: "git reset --hard *",
      effect: "ask"
    });
    // OpenCode is last-match-wins; a generated catch-all would override personal rules.
    expect(permissions.map((rule) => rule.resource)).not.toContain("*");
    // Flag rules stay with the plugin: a glob cannot constrain a flag by name.
    expect(permissions.some((rule) => rule.resource.startsWith("git push"))).toBe(false);
  });
});

describe("mergeMcpSources", () => {
  it("adds personal entries that do not collide and tracks them", () => {
    const merged = mergeMcpSources(
      { mcpServers: { team: { command: "t" } } },
      { mcpServers: { mine: { command: "m" } } }
    );
    expect(Object.keys(merged.source.mcpServers).sort()).toEqual(["mine", "team"]);
    expect([...merged.personalNames]).toEqual(["mine"]);
    expect(merged.collisions).toEqual([]);
  });

  it("reports collisions and keeps team entries on conflicts", () => {
    const merged = mergeMcpSources(
      { mcpServers: { shared: { command: "t" } } },
      { mcpServers: { shared: { command: "m" } } }
    );
    expect(merged.collisions).toEqual(["shared"]);
    expect(merged.source.mcpServers.shared).toEqual({ command: "t" });
  });
});

describe("resolveInstallMcpSource", () => {
  it("keeps compatible personal MCPs when explicit team MCPs are selected", () => {
    const resolved = resolveInstallMcpSource(
      {
        mcpServers: {
          context7: { command: "context7-bin", agents: ["codex"] },
          firecrawl: { command: "firecrawl-bin", default: false, agents: ["codex"] },
          personal: { command: "personal-bin", agents: ["codex"] },
          "personal-claude": { command: "personal-claude-bin", agents: ["claude"] }
        }
      },
      {
        agent: "codex",
        mcps: ["context7"],
        personalNames: new Set(["personal", "personal-claude"]),
        localEnv: {}
      }
    );

    expect(Object.keys(resolved.source.mcpServers).sort()).toEqual(["context7", "personal"]);
  });

  it("keeps team opt-in MCPs opt-in by default", () => {
    const resolved = resolveInstallMcpSource(
      {
        mcpServers: {
          context7: { command: "context7-bin" },
          firecrawl: { command: "firecrawl-bin", default: false }
        }
      },
      {
        agent: "codex",
        mcps: [],
        personalNames: new Set(),
        localEnv: {}
      }
    );

    expect(Object.keys(resolved.source.mcpServers)).toEqual(["context7"]);
  });
});

describe("parseAgentDefinitionFile", () => {
  it("parses name, description, frontmatter, and body", () => {
    const def = parseAgentDefinitionFile("kaine-implementer", agentDef("kaine-implementer"));
    expect(def.name).toBe("kaine-implementer");
    expect(def.description).toBe("Does agent things.");
    expect(def.frontmatterRaw).toContain("name: kaine-implementer");
    expect(def.frontmatterRaw).toContain("model: inherit");
    expect(def.body).toBe("System prompt.\n");
  });

  it("errors when the name does not match the file name", () => {
    expect(() => parseAgentDefinitionFile("kaine-implementer", agentDef("kaine-explorer"))).toThrow(
      /does not match file name/
    );
  });

  it("errors when required fields are missing", () => {
    expect(() =>
      parseAgentDefinitionFile("kaine-foo", "---\ndescription: x\n---\n\nBody.")
    ).toThrow(/missing 'name'/);
    expect(() =>
      parseAgentDefinitionFile("kaine-foo", "---\nname: kaine-foo\n---\n\nBody.")
    ).toThrow(/missing 'description'/);
  });

  it("errors when the body is empty", () => {
    expect(() =>
      parseAgentDefinitionFile("kaine-foo", "---\nname: kaine-foo\ndescription: x\n---\n\n")
    ).toThrow(/body is empty/);
  });

  it("errors when frontmatter is missing", () => {
    expect(() => parseAgentDefinitionFile("kaine-foo", "no frontmatter here")).toThrow(
      /missing YAML frontmatter/
    );
  });
});

describe("renderClaudeAgentDefinition", () => {
  it("round-trips frontmatter and body with a trailing newline", () => {
    const def = parseAgentDefinitionFile("kaine-implementer", agentDef("kaine-implementer"));
    const output = renderClaudeAgentDefinition(def);
    expect(output).toBe(
      "---\nname: kaine-implementer\ndescription: Does agent things.\nmodel: inherit\n---\nSystem prompt.\n"
    );
    expect(output.endsWith("\n")).toBe(true);
  });
});

describe("renderGrokAgentDefinition", () => {
  it("replaces a Claude model alias with inherit", () => {
    const def = parseAgentDefinitionFile(
      "kaine-explorer",
      agentDef("kaine-explorer").replace("model: inherit", "model: sonnet\ntools: Read")
    );
    expect(renderGrokAgentDefinition(def)).toBe(
      "---\nname: kaine-explorer\ndescription: Does agent things.\nmodel: inherit\ntools: Read\n---\nSystem prompt.\n"
    );
  });
});

describe("renderOpencodeAgentDefinition", () => {
  it("turns a Claude tool allowlist into OpenCode subagent denials", () => {
    const def = parseAgentDefinitionFile(
      "kaine-explorer",
      agentDef("kaine-explorer", "Reads.", "Explore.").replace(
        "model: inherit",
        "model: inherit\ntools: Read, Grep, Glob"
      )
    );
    expect(renderOpencodeAgentDefinition(def)).toBe(
      [
        "---",
        'description: "Reads."',
        "mode: subagent",
        "permissions:",
        "  - action: edit",
        '    resource: "*"',
        "    effect: deny",
        "  - action: shell",
        '    resource: "*"',
        "    effect: deny",
        "  - action: webfetch",
        '    resource: "*"',
        "    effect: deny",
        "  - action: websearch",
        '    resource: "*"',
        "    effect: deny",
        "  - action: subagent",
        '    resource: "*"',
        "    effect: deny",
        "---",
        "Explore.",
        ""
      ].join("\n")
    );
  });

  it("leaves permissions to the caller when the source has no tool allowlist", () => {
    const def = parseAgentDefinitionFile("kaine-implementer", agentDef("kaine-implementer"));
    expect(renderOpencodeAgentDefinition(def)).toBe(
      '---\ndescription: "Does agent things."\nmode: subagent\n---\nSystem prompt.\n'
    );
  });
});

describe("discoverAgentDefinitions", () => {
  const withAgentsDir = (fn: (dir: string) => void): void => {
    const root = mkdtempSync(join(tmpdir(), "kaine-agents-"));
    const dir = join(root, "agents");
    mkdirSync(dir, { recursive: true });
    try {
      fn(dir);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };

  it("returns definitions sorted by name", () => {
    withAgentsDir((dir) => {
      writeFileSync(join(dir, "kaine-implementer.md"), agentDef("kaine-implementer"));
      writeFileSync(join(dir, "kaine-explorer.md"), agentDef("kaine-explorer"));
      const defs = discoverAgentDefinitions(kaineSource(dir));
      expect(defs.map((def) => def.name)).toEqual(["kaine-explorer", "kaine-implementer"]);
    });
  });

  it("rejects a non-kaine name", () => {
    withAgentsDir((dir) => {
      writeFileSync(join(dir, "helper.md"), agentDef("helper"));
      expect(() => discoverAgentDefinitions(kaineSource(dir))).toThrow(/must start with 'kaine-'/);
    });
  });

  it("returns an empty list when the directory is missing", () => {
    expect(
      discoverAgentDefinitions(kaineSource(join(tmpdir(), "kaine-agents-missing-xyz")))
    ).toEqual([]);
  });
});

describe("project skill and agent sources", () => {
  const withSourceDirs = (fn: (template: string, project: string) => void): void => {
    const root = mkdtempSync(join(tmpdir(), "kaine-project-sources-"));
    const template = join(root, "skills");
    const project = join(root, "project-skills");
    mkdirSync(template, { recursive: true });
    mkdirSync(project, { recursive: true });
    try {
      fn(template, project);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };

  it("discovers project skills that use the project prefix next to template skills", () => {
    withSourceDirs((template, project) => {
      writeFileSync(join(template, "kaine-review.md"), skillDef("kaine-review"));
      writeFileSync(join(project, "acme-deploy.md"), skillDef("acme-deploy"));
      const skills = discoverSkills([...kaineSource(template), { dir: project, prefix: "acme-" }]);
      expect(skills.map((skill) => skill.name)).toEqual(["acme-deploy", "kaine-review"]);
    });
  });

  it("rejects a project skill without the project prefix", () => {
    withSourceDirs((template, project) => {
      writeFileSync(join(project, "deploy.md"), skillDef("deploy"));
      expect(() =>
        discoverSkills([...kaineSource(template), { dir: project, prefix: "acme-" }])
      ).toThrow(/must start with 'acme-'/);
    });
  });

  it("rejects project agents when no adoption record names the prefix", () => {
    withSourceDirs((template, project) => {
      writeFileSync(join(project, "acme-helper.md"), agentDef("acme-helper"));
      const sources = [...kaineSource(template), { dir: project, prefix: null }];
      expect(() => discoverAgentDefinitions(sources)).toThrow(/template\.json/);
      expect(lintAgentDefinitionsDir(sources)).toEqual([
        expect.objectContaining({
          level: "error",
          message: expect.stringContaining("template.json")
        })
      ]);
    });
  });

  it("lets the installer remove only template and project outputs, never personal copies", () => {
    const isManaged = managedNamePredicate("acme-");
    expect(["kaine-review", "acme-deploy", "my-review", "review"].filter(isManaged)).toEqual([
      "kaine-review",
      "acme-deploy"
    ]);
    expect(managedNamePredicate(null)("acme-deploy")).toBe(false);
  });
});

describe("lintAgentDefinitionsDir", () => {
  const withAgentsDir = (fn: (dir: string) => void): void => {
    const root = mkdtempSync(join(tmpdir(), "kaine-agents-lint-"));
    const dir = join(root, "agents");
    mkdirSync(dir, { recursive: true });
    try {
      fn(dir);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };

  it("passes for a valid definition", () => {
    withAgentsDir((dir) => {
      writeFileSync(join(dir, "kaine-implementer.md"), agentDef("kaine-implementer"));
      expect(lintAgentDefinitionsDir(kaineSource(dir))).toEqual([]);
    });
  });

  it("flags a non-kaine name", () => {
    withAgentsDir((dir) => {
      writeFileSync(join(dir, "helper.md"), agentDef("helper"));
      const issues = lintAgentDefinitionsDir(kaineSource(dir));
      expect(issues).toHaveLength(1);
      expect(issues[0]?.level).toBe("error");
      expect(issues[0]?.message).toContain("kaine-");
    });
  });

  it("flags an empty body", () => {
    withAgentsDir((dir) => {
      writeFileSync(
        join(dir, "kaine-implementer.md"),
        "---\nname: kaine-implementer\ndescription: x\n---\n\n"
      );
      const issues = lintAgentDefinitionsDir(kaineSource(dir));
      expect(
        issues.some((issue) => issue.level === "error" && /body is empty/.test(issue.message))
      ).toBe(true);
    });
  });
});

describe("computeAgentDefinitionDrift", () => {
  const withInstall = (
    fn: (dir: string, defs: ReturnType<typeof parseAgentDefinitionFile>[]) => void
  ): void => {
    const root = mkdtempSync(join(tmpdir(), "kaine-agents-drift-"));
    const dir = join(root, "agents");
    mkdirSync(dir, { recursive: true });
    const defs = [
      parseAgentDefinitionFile("kaine-implementer", agentDef("kaine-implementer")),
      parseAgentDefinitionFile("kaine-explorer", agentDef("kaine-explorer"))
    ];
    try {
      fn(dir, defs);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };

  it("reports no drift when installed files match canonical", () => {
    withInstall((dir, defs) => {
      for (const def of defs) {
        writeFileSync(join(dir, `${def.name}.md`), renderClaudeAgentDefinition(def));
      }
      const drift = computeAgentDefinitionDrift(defs, dir);
      expect(drift.missing).toEqual([]);
      expect(drift.stale).toEqual([]);
      expect(drift.orphan).toEqual([]);
    });
  });

  it("reports a mutated installed file as stale", () => {
    withInstall((dir, defs) => {
      for (const def of defs) {
        writeFileSync(join(dir, `${def.name}.md`), renderClaudeAgentDefinition(def));
      }
      writeFileSync(join(dir, "kaine-implementer.md"), "mutated\n");
      const drift = computeAgentDefinitionDrift(defs, dir);
      expect(drift.stale).toEqual(["kaine-implementer"]);
    });
  });

  it("reports a missing installed file", () => {
    withInstall((dir, defs) => {
      writeFileSync(
        join(dir, "kaine-explorer.md"),
        renderClaudeAgentDefinition(defs.find((def) => def.name === "kaine-explorer")!)
      );
      const drift = computeAgentDefinitionDrift(defs, dir);
      expect(drift.missing).toEqual(["kaine-implementer"]);
    });
  });

  it("reports a stray kaine- installed file as orphan", () => {
    withInstall((dir, defs) => {
      for (const def of defs) {
        writeFileSync(join(dir, `${def.name}.md`), renderClaudeAgentDefinition(def));
      }
      writeFileSync(join(dir, "kaine-stray.md"), "stray\n");
      const drift = computeAgentDefinitionDrift(defs, dir);
      expect(drift.orphan).toEqual(["kaine-stray"]);
    });
  });

  it("ignores non-kaine installed files", () => {
    withInstall((dir, defs) => {
      for (const def of defs) {
        writeFileSync(join(dir, `${def.name}.md`), renderClaudeAgentDefinition(def));
      }
      writeFileSync(join(dir, "my-personal-agent.md"), "personal\n");
      const drift = computeAgentDefinitionDrift(defs, dir);
      expect(drift.orphan).toEqual([]);
    });
  });
});

describe("missingEnvVarsForMcpServers", () => {
  it("reports missing env vars only for skipped MCP servers", () => {
    const missing = missingEnvVarsForMcpServers(
      {
        mcpServers: {
          skipped: {
            command: "skipped-bin",
            env: {
              TOKEN: "${SKIPPED_TOKEN}",
              URL: "${SKIPPED_URL:-https://example.com}"
            }
          },
          unrelated: {
            command: "unrelated-bin",
            env: {
              TOKEN: "${UNRELATED_TOKEN}"
            }
          }
        }
      },
      ["skipped"],
      {}
    );

    expect(missing).toEqual(["SKIPPED_TOKEN"]);
  });
});

describe("claudePermissionEntries", () => {
  it("emits the exact and trailing-argument forms for command-only rules", () => {
    const entries = claudePermissionEntries([
      { id: "a", decision: "deny", command: "pnpm db:push", reason: "r" },
      { id: "b", decision: "ask", command: "gh pr merge", reason: "r" }
    ]);

    // Both forms: a pnpm script name contains a colon, which makes the `:*`
    // wildcard form ambiguous.
    expect(entries.deny).toEqual(["Bash(pnpm db:push)", "Bash(pnpm db:push *)"]);
    expect(entries.ask).toEqual(["Bash(gh pr merge)", "Bash(gh pr merge *)"]);
  });

  it("omits flag rules, which the Bash matcher cannot express", () => {
    const entries = claudePermissionEntries([
      { id: "c", decision: "deny", command: "git", flag: "--no-verify", reason: "r" }
    ]);

    expect(entries.deny).toEqual([]);
    expect(entries.ask).toEqual([]);
  });
});

describe("opencodePermissionEntries", () => {
  it("maps command-only rules to ordered shell rules and omits flag rules", () => {
    expect(
      opencodePermissionEntries([
        { id: "a", decision: "deny", command: "pnpm db:push", reason: "r" },
        { id: "b", decision: "ask", command: "pnpm db:seed", reason: "r" },
        { id: "c", decision: "deny", command: "git", flag: "--no-verify", reason: "r" }
      ])
    ).toEqual([
      { action: "shell", resource: "pnpm db:push *", effect: "deny" },
      { action: "shell", resource: "pnpm db:seed *", effect: "ask" }
    ]);
  });
});

describe("renderGuardedCommandsSection", () => {
  it("documents every rule, including the flag rules enforcement omits", () => {
    const rules = readPermissionsSource();
    const section = renderGuardedCommandsSection(rules);

    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(section, rule.id).toContain(rule.command);
      expect(section, rule.id).toContain(rule.reason);
    }
    // The enforcement asymmetry is stated rather than left to be discovered.
    expect(section).toContain("degrades to an advisory");
  });

  it("emits no markdown table, which prettier would realign into permanent drift", () => {
    // Regression: a generated table in AGENTS.md is reformatted by lint-staged
    // on commit, so ai:doctor --strict then reports drift on every run.
    expect(renderGuardedCommandsSection(readPermissionsSource())).not.toMatch(/^\|/m);
  });
});

describe("renderGrokPreToolUseHook", () => {
  it("registers a PascalCase PreToolUse command hook", () => {
    const parsed = JSON.parse(renderGrokPreToolUseHook()) as {
      hooks: { PreToolUse: Array<{ matcher: string; hooks: Array<{ command: string }> }> };
    };

    expect(parsed.hooks.PreToolUse[0]?.matcher).toBe(".*");
    expect(parsed.hooks.PreToolUse[0]?.hooks[0]?.command).toContain("pre-tool-use.mjs");
    expect(parsed.hooks.PreToolUse[0]?.hooks[0]?.command).toContain("--agent grok");
  });
});

describe("checkContextBudget", () => {
  const issue = (level: "error" | "warning", message: string) =>
    expect.objectContaining({ level, message: expect.stringContaining(message) });

  it.each([
    { words: 101, expected: [issue("error", "101 words, over its context budget of 100")] },
    { words: 100, expected: [] },
    { words: 95, expected: [] },
    { words: 94, expected: [issue("warning", "lower its budget from 100")] },
    { words: null, expected: [issue("error", "AGENTS.md has a budget but does not exist")] }
  ])("reports $words words against a budget of 100", ({ words, expected }) => {
    expect(checkContextBudget({ "AGENTS.md": 100 }, { "AGENTS.md": words })).toEqual(expected);
  });
});
