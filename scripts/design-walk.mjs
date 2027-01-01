#!/usr/bin/env node
/* global URL, addEventListener, clearTimeout, console, document, getComputedStyle, innerHeight, innerWidth, localStorage, location, MutationObserver, process, setTimeout, window */
/**
 * pnpm design:walk — photographs every screen and state of a running web app, measures them,
 * and replays tasks. The plan format is in docs/agents/design-team.md.
 *
 * Usage:
 *   pnpm design:walk <plan.json> [--out DIR] [--only a,b] [--schemes light] [--skip-tasks] [--skip-screens]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { leftLogin, mergeRows, planJobs, selectByName } from "./design-walk.util.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: "string" },
    schemes: { type: "string" },
    out: { type: "string" },
    "skip-screens": { type: "boolean", default: false },
    "skip-tasks": { type: "boolean", default: false }
  }
});
if (!positionals[0]) {
  console.error("usage: pnpm design:walk <plan.json> [--out DIR] [--only a,b]");
  process.exit(2);
}
const planPath = resolve(positionals[0]);
const plan = JSON.parse(readFileSync(planPath, "utf8"));
const out = resolve(values.out ?? join(dirname(planPath), "walk"));
mkdirSync(out, { recursive: true });

// Playwright and axe-core belong to the e2e workspace, so the root package does not list them.
const e2e = createRequire(
  join(dirname(fileURLToPath(import.meta.url)), "../apps/e2e/package.json")
);
const { chromium } = e2e("@playwright/test");
const axePath = createRequire(e2e.resolve("@axe-core/playwright")).resolve("axe-core");
const axeSource = readFileSync(axePath, "utf8");
const hooks = plan.hooks
  ? await import(pathToFileURL(resolve(dirname(planPath), plan.hooks)).href)
  : {};

const VIEWPORTS = plan.viewports ?? { desktop: [1440, 900], phone: [390, 844] };
const SCHEMES = values.schemes?.split(",") ?? plan.schemes ?? ["light"];
const settleMax = plan.settle ?? 3000;
/** Resolves when nothing in the page has changed for a moment, or after the longest wait. */
const quietOnce = (page, max, still) =>
  page.evaluate(
    ([max, still]) =>
      new Promise((done) => {
        let timer = setTimeout(done, still);
        const watcher = new MutationObserver(() => {
          clearTimeout(timer);
          timer = setTimeout(done, still);
        });
        watcher.observe(document, {
          attributes: true,
          characterData: true,
          childList: true,
          subtree: true
        });
        setTimeout(done, max);
      }),
    [max, still]
  );
// A step can start a navigation that replaces the document during the wait. The evaluation then
// rejects, although the step worked, so wait for the new document and watch that one.
const quiet = (page, max = settleMax, still = 300) =>
  quietOnce(page, max, still).catch(async () => {
    await page.waitForLoadState("load");
    await quietOnce(page, max, still);
  });
const LOADING = plan.loading ?? '[data-slot="skeleton"],[class*="skeleton" i],[class*="spinner" i]';
/** False when the page is still empty or shows loading placeholders after the longest wait. */
const loaded = (page) =>
  page
    .waitForFunction(
      (loading) =>
        document.body?.innerText.trim() &&
        ![...document.querySelectorAll(loading)].some((el) => {
          const b = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return (
            b.width > 1 &&
            b.height > 1 &&
            b.top < innerHeight &&
            b.bottom > 0 &&
            style.visibility !== "hidden" &&
            style.opacity !== "0"
          );
        }),
      LOADING,
      { timeout: 6000 }
    )
    .then(
      () => true,
      () => false
    );
const only = values.only?.split(",");
const wanted = selectByName(plan, only);
const ACTIONS = new Set([
  "click",
  "fill",
  "press",
  "goto",
  "wait",
  "text",
  "hover",
  "select",
  "scroll"
]);

/** A locator from ["button", "Save"] (role and name) or ["css=..."] / ["text=..."] / ["label=..."]. */
function locate(page, [kind, name, nth = 0]) {
  if (kind.startsWith("css=")) return page.locator(kind.slice(4)).nth(name ?? 0);
  if (kind.startsWith("text=")) return page.getByText(kind.slice(5)).nth(name ?? 0);
  if (kind.startsWith("label=")) return page.getByLabel(kind.slice(6)).nth(name ?? 0);
  const pattern = /^\/.*\/i?$/.test(name ?? "")
    ? new RegExp(name.replace(/^\/|\/i?$/g, ""), "i")
    : name;
  return page
    .getByRole(kind, pattern ? { name: pattern, exact: typeof pattern === "string" } : {})
    .nth(nth);
}

async function act(page, [action, ...rest], timeout = 8000) {
  if (!ACTIONS.has(action)) throw new Error(`unknown action ${action}`);
  if (action === "goto")
    return page.goto(new URL(rest[0], plan.baseURL).href, { waitUntil: "load" });
  if (action === "wait") return page.waitForTimeout(rest[0]);
  if (action === "text") return page.getByText(rest[0]).first().waitFor({ timeout });
  if (action === "press") return page.keyboard.press(rest[0]);
  if (action === "scroll") return page.mouse.wheel(0, rest[0]);
  if (action === "fill") return locate(page, rest.slice(0, -1)).fill(rest.at(-1), { timeout });
  if (action === "select")
    return locate(page, rest.slice(0, -1)).selectOption(rest.at(-1), { timeout });
  return locate(page, rest)[action]({ timeout });
}

/** Runs in the page. Facts a reviewer would otherwise guess from a picture. */
function measure() {
  const shown = (el) => {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return (
      box.width > 1 &&
      box.height > 1 &&
      style.visibility !== "hidden" &&
      style.opacity !== "0" &&
      !el.closest("[aria-hidden=true],[inert]")
    );
  };
  const onFirstScreen = (el) => {
    const box = el.getBoundingClientRect();
    return box.top < innerHeight && box.bottom > 0 && box.left < innerWidth && box.right > 0;
  };
  const label = (el) =>
    (
      el.getAttribute("aria-label") ||
      el.labels?.[0]?.innerText ||
      el.innerText ||
      (el.matches("input[type=submit],input[type=button],input[type=reset]") && el.value) ||
      el.title ||
      el.placeholder ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 60);
  const main = document.querySelector("main") ?? document.body;
  const controls = [
    ...document.querySelectorAll(
      "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=menuitem],[role=combobox]"
    )
  ].filter(shown);
  const first = controls.filter(onFirstScreen);
  const inMain = first.filter((el) => main.contains(el));
  const texts = [...document.querySelectorAll("body *")].filter(
    (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && shown(el)
  );
  const sizes = {};
  for (const el of texts)
    sizes[getComputedStyle(el).fontSize] = (sizes[getComputedStyle(el).fontSize] ?? 0) + 1;
  const scroller = [main, ...main.querySelectorAll("*"), document.scrollingElement]
    .filter(
      (el) =>
        el &&
        el.scrollHeight > el.clientHeight + 4 &&
        /auto|scroll|visible/.test(getComputedStyle(el).overflowY) &&
        el.clientHeight > innerHeight / 2
    )
    .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
  return {
    title: document.title,
    url: location.pathname + location.search,
    headings: [...document.querySelectorAll("h1,h2,h3")]
      .filter(shown)
      .map((h) => `${h.tagName} ${h.innerText.trim().slice(0, 70)}`)
      .slice(0, 30),
    controlsOnFirstScreen: first.length,
    controlsInMain: inMain.length,
    controlNames: inMain.map(label).slice(0, 80),
    wordsOnFirstScreen: texts
      .filter(onFirstScreen)
      .map((el) =>
        [...el.childNodes]
          .filter((n) => n.nodeType === 3)
          .map((n) => n.data)
          .join(" ")
      )
      .join(" ")
      .split(/\s+/)
      .filter(Boolean).length,
    screensLong: scroller ? +(scroller.scrollHeight / scroller.clientHeight).toFixed(1) : 1,
    sidewaysScroll: document.documentElement.scrollWidth > innerWidth + 1,
    unnamedControls: controls
      .filter(
        (el) =>
          !label(el) &&
          !el.getAttribute("aria-labelledby") &&
          !el.querySelector("img[alt]:not([alt=''])")
      )
      .map((el) => el.outerHTML.slice(0, 120))
      .slice(0, 10),
    smallTargets: controls
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return (
          (b.width < 24 || b.height < 24) &&
          !(el.tagName === "A" && getComputedStyle(el).display === "inline")
        );
      })
      .map((el) => {
        const b = el.getBoundingClientRect();
        return `${label(el) || el.tagName} ${Math.round(b.width)}x${Math.round(b.height)}`;
      })
      .slice(0, 15),
    fontSizes: sizes
  };
}

const browser = await chromium.launch();
const errors = [];

async function newContext(viewport, scheme, storageState) {
  const [width, height] = VIEWPORTS[viewport] ?? VIEWPORTS[Object.keys(VIEWPORTS)[0]];
  const context = await browser.newContext({
    colorScheme: scheme,
    deviceScaleFactor: 1,
    hasTouch: width < 600,
    locale: plan.locale ?? "en-US",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    storageState,
    viewport: { width, height }
  });
  const local = Object.entries(plan.localStorage ?? {}).map(([k, v]) => [
    k,
    String(v).replace("{scheme}", scheme)
  ]);
  await context.addInitScript((pairs) => {
    for (const [k, v] of pairs)
      try {
        localStorage.setItem(k, v);
      } catch {
        /* opaque origin */
      }
  }, local);
  if (plan.hideCss)
    await context.addInitScript(
      (css) =>
        addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = css;
          document.head.append(s);
        }),
      plan.hideCss
    );
  return context;
}

let storageState;
if (plan.login) {
  const context = await newContext(Object.keys(VIEWPORTS)[0], SCHEMES[0]);
  const page = await context.newPage();
  // Sign-in can need the same mocks as the screens, such as a desktop shell bridge.
  await hooks.setup?.(page, plan.login);
  await act(page, ["goto", plan.login.path]);
  for (const step of plan.login.steps) await act(page, step);
  await page.waitForURL(leftLogin(plan.login.path, plan.baseURL), { timeout: 20000 });
  storageState = await context.storageState();
  await context.close();
}

const results = [];
const jobs = values["skip-screens"] ? [] : planJobs(plan.screens ?? [], VIEWPORTS, SCHEMES, wanted);

// Screens of one kind share a context, so the browser cache makes them fast. A screen that
// changes data asks for its own with "isolated": true.
const contexts = new Map();
function contextFor(screen, viewport, scheme) {
  const create = () => newContext(viewport, scheme, screen.signedOut ? undefined : storageState);
  if (screen.isolated) return create();
  const key = [viewport, scheme, screen.signedOut, screen.fresh].join();
  if (!contexts.has(key)) contexts.set(key, create());
  return contexts.get(key);
}

async function shoot({ screen, viewport, scheme }) {
  const id = `${screen.name}.${viewport}.${scheme}`;
  const context = await contextFor(screen, viewport, scheme);
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text().slice(0, 200)));
  page.on("pageerror", (e) => problems.push(`page: ${String(e).slice(0, 200)}`));
  try {
    await hooks.setup?.(page, screen);
    await act(page, ["goto", screen.path]);
    await quiet(page);
    // A screen that shows the loading state on purpose never loses its placeholders.
    if (!screen.showsLoading) await loaded(page);
    if (screen.ready) await act(page, ["text", screen.ready]);
    for (const step of screen.steps ?? []) {
      await act(page, step);
      await quiet(page, 1500, 150);
    }
    if (screen.settle) await page.waitForTimeout(screen.settle);
    const isLoaded = screen.showsLoading || (await loaded(page));
    if (isLoaded) await quiet(page, 1500, 150);
    await page.screenshot({ path: join(out, `${id}.png`), animations: "disabled" });
    const facts = await page.evaluate(measure);
    await page.evaluate(axeSource);
    facts.axe = (
      await page.evaluate(() =>
        window.axe.run(document, {
          resultTypes: ["violations"],
          runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]
        })
      )
    ).violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      count: v.nodes.length,
      where: v.nodes.slice(0, 3).map((n) => n.target.join(" "))
    }));
    results.push({
      id,
      screen: screen.name,
      viewport,
      scheme,
      ...(isLoaded ? {} : { stillLoading: true }),
      ...facts,
      consoleErrors: [...new Set(problems)].slice(0, 5)
    });
  } catch (error) {
    errors.push(`${id}: ${String(error).split("\n")[0]}`);
    await page.screenshot({ path: join(out, `${id}.FAILED.png`) }).catch(() => {});
  }
  await (screen.isolated ? context : page).close();
}

/** Replays one task and counts what it costs. The same steps before and after a redesign give a fair comparison. */
async function runTask(task) {
  const viewport = task.viewport ?? Object.keys(VIEWPORTS)[0];
  const context = await newContext(viewport, SCHEMES[0], task.signedOut ? undefined : storageState);
  const page = await context.newPage();
  const seen = new Set();
  const cost = { task: task.name, presses: 0, typed: 0, screens: 0, done: false };
  try {
    await hooks.setup?.(page, task);
    await act(page, ["goto", task.start]);
    await quiet(page);
    let n = 0;
    const picture = () =>
      page.screenshot({
        path: join(out, `task-${task.name}-${String(n++).padStart(2, "0")}.png`),
        animations: "disabled"
      });
    const see = async () =>
      seen.add(
        new URL(page.url()).pathname + (await page.locator("[role=dialog]:visible").count())
      );
    await see();
    await picture();
    for (const step of task.steps) {
      await act(page, step);
      if (["click", "press", "select"].includes(step[0])) cost.presses += 1;
      if (step[0] === "fill") cost.typed += 1;
      await quiet(page, 1500, 200);
      await see();
      await picture();
    }
    if (task.done) {
      await act(page, ["text", task.done]);
      // The words can arrive after the last quiet wait, so the last picture shows the result.
      await picture();
    }
    cost.done = true;
  } catch (error) {
    cost.stoppedAt = String(error).split("\n")[0];
  }
  cost.screens = seen.size;
  await context.close();
  return cost;
}

const tasks = values["skip-tasks"] ? [] : (plan.tasks ?? []).filter((t) => wanted(t.name));
const taskResults = [];
const queue = [
  ...jobs.map((job) => () => shoot(job)),
  ...tasks.map((t) => async () => taskResults.push(await runTask(t)))
];
await Promise.all(
  Array.from({ length: plan.concurrency ?? 4 }, async () => {
    for (let job; (job = queue.shift());) await job();
  })
);

results.sort((a, b) => a.id.localeCompare(b.id));
/** Writes the rows of this run, and in a partial run (--only) keeps the rows it did not attempt. */
function writeRows(file, fresh, attempted, key) {
  const path = join(out, file);
  const previous = only && existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : [];
  writeFileSync(
    path,
    JSON.stringify(mergeRows(previous, fresh, attempted, Boolean(only), key), null, 1)
  );
}
if (jobs.length)
  writeRows(
    "facts.json",
    results,
    jobs.map((job) => `${job.screen.name}.${job.viewport}.${job.scheme}`),
    "id"
  );
if (results.length) {
  // One picture of many screens, so a reviewer can see the whole app at once.
  if (!only)
    for (const viewport of Object.keys(VIEWPORTS))
      for (const scheme of SCHEMES) {
        const group = results.filter((r) => r.viewport === viewport && r.scheme === scheme);
        for (let i = 0; i < group.length; i += 9) {
          const wide = VIEWPORTS[viewport][0] > 600;
          const cells = group
            .slice(i, i + 9)
            .map(
              (r) =>
                `<figure><figcaption>${r.screen}</figcaption><img src="data:image/png;base64,${readFileSync(join(out, `${r.id}.png`)).toString("base64")}"></figure>`
            )
            .join("");
          const page = await browser.newPage({
            viewport: { width: wide ? 1800 : 1500, height: 800 }
          });
          await page.setContent(
            `<style>body{margin:12px;background:#888;display:grid;grid-template-columns:repeat(${wide ? 3 : 5},1fr);gap:12px;font:600 15px system-ui}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px;background:#fff}</style>${cells}`
          );
          await page.screenshot({
            path: join(out, `sheet-${viewport}-${scheme}-${i / 9 + 1}.png`),
            fullPage: true
          });
          await page.close();
        }
      }
}
if (tasks.length)
  writeRows(
    "tasks.json",
    taskResults,
    tasks.map((task) => task.name),
    "task"
  );
await browser.close();

for (const r of results) {
  const serious = r.axe?.filter((v) => ["critical", "serious"].includes(v.impact)) ?? [];
  console.log(
    [
      r.id.padEnd(38),
      `controls ${String(r.controlsInMain).padStart(3)}`,
      `words ${String(r.wordsOnFirstScreen).padStart(4)}`,
      `long ${r.screensLong}`,
      r.stillLoading ? "STILL LOADING" : "",
      r.sidewaysScroll ? "SIDEWAYS" : "",
      r.smallTargets.length ? `small ${r.smallTargets.length}` : "",
      r.unnamedControls.length ? `unnamed ${r.unnamedControls.length}` : "",
      serious.length ? `axe ${serious.map((v) => `${v.id}×${v.count}`).join(",")}` : "",
      r.consoleErrors.length ? `console ${r.consoleErrors.length}` : ""
    ]
      .filter(Boolean)
      .join("  ")
  );
}
for (const t of taskResults)
  console.log(
    `task ${t.task}: ${t.done ? "done" : `STOPPED (${t.stoppedAt})`}, ${t.presses} presses, ${t.typed} fields, ${t.screens} screens`
  );
if (errors.length) {
  console.log(`\n${errors.length} not captured:`);
  for (const e of errors) console.log(` - ${e}`);
}
console.log(`\n${out}`);
process.exitCode = errors.length || taskResults.some((t) => !t.done) ? 1 : 0;
