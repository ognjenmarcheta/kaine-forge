/* global URL */
/** Plan checks and result merging for pnpm design:walk. Nothing here needs a browser. */

/** A name filter from --only. Throws when a part matches no screen or task, so a typo cannot pass as an empty run. */
export function selectByName(plan, only) {
  if (!only) return () => true;
  const names = [...(plan.screens ?? []), ...(plan.tasks ?? [])].map((entry) => entry.name);
  const unmatched = only.filter((part) => !names.some((name) => name.includes(part)));
  if (unmatched.length)
    throw new Error(`--only matches no screen or task: ${unmatched.join(", ")}`);
  return (name) => only.some((part) => name.includes(part));
}

/** One job for each screen, viewport, and scheme. Dark is photographed at the main viewport only. */
export function planJobs(screens, viewports, schemes, wanted) {
  const names = Object.keys(viewports);
  const jobs = [];
  for (const screen of screens) {
    if (!wanted(screen.name)) continue;
    for (const viewport of screen.viewports ?? names) {
      if (!names.includes(viewport))
        throw new Error(
          `screen ${screen.name}: unknown viewport "${viewport}" (plan has ${names.join(", ")})`
        );
      for (const scheme of screen.schemes ??
        (viewport === names[0] ? schemes : schemes.slice(0, 1)))
        jobs.push({ screen, viewport, scheme });
    }
  }
  return jobs;
}

/**
 * Rows for facts.json or tasks.json. A partial run keeps the rows it did not attempt. A row whose
 * new capture failed goes, so an old measurement cannot stand for the current run.
 */
export function mergeRows(previous, fresh, attempted, partial, key) {
  const tried = new Set(attempted);
  const kept = partial ? previous.filter((row) => !tried.has(row[key])) : [];
  return [...kept, ...fresh].sort((a, b) => a[key].localeCompare(b[key]));
}

/** True when a URL is no longer the sign-in page. A query in the plan's login path does not count. */
export function leftLogin(loginPath, baseURL) {
  const loginPathname = new URL(loginPath, baseURL).pathname;
  return (url) => !url.pathname.startsWith(loginPathname);
}
