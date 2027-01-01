/* global URL */
import assert from "node:assert/strict";
import { test } from "node:test";

import { leftLogin, mergeRows, planJobs, selectByName } from "./design-walk.util.mjs";

const plan = {
  screens: [{ name: "home" }, { name: "settings-profile" }],
  tasks: [{ name: "add-task" }]
};
const viewports = { desktop: [1440, 900], phone: [390, 844] };

test("--only selects screens and tasks by part of their name", () => {
  const wanted = selectByName(plan, ["settings", "add"]);
  assert.deepEqual(
    ["home", "settings-profile", "add-task"].map((name) => wanted(name)),
    [false, true, true]
  );
});

test("--only with a part that matches nothing stops the run and names the part", () => {
  assert.throws(() => selectByName(plan, ["home", "hoem"]), /matches no screen or task: hoem$/);
});

test("a screen is photographed in each viewport, and in dark at the main viewport only", () => {
  const jobs = planJobs([{ name: "home" }], viewports, ["light", "dark"], () => true);
  assert.deepEqual(
    jobs.map((job) => `${job.viewport}.${job.scheme}`),
    ["desktop.light", "desktop.dark", "phone.light"]
  );
});

test("an unknown viewport name stops the run instead of taking the main viewport", () => {
  assert.throws(
    () => planJobs([{ name: "home", viewports: ["phon"] }], viewports, ["light"], () => true),
    /screen home: unknown viewport "phon"/
  );
});

test("a partial run keeps the rows it did not attempt and drops a row whose new capture failed", () => {
  const previous = [
    { id: "home.desktop.light", words: 10 },
    { id: "list.desktop.light", words: 20 },
    { id: "settings.desktop.light", words: 30 }
  ];
  const fresh = [{ id: "settings.desktop.light", words: 31 }];
  const attempted = ["home.desktop.light", "settings.desktop.light"];
  assert.deepEqual(mergeRows(previous, fresh, attempted, true, "id"), [
    { id: "list.desktop.light", words: 20 },
    { id: "settings.desktop.light", words: 31 }
  ]);
});

test("a full run replaces every earlier row", () => {
  const previous = [{ task: "old-task", done: true }];
  const fresh = [{ task: "add-task", done: true }];
  assert.deepEqual(mergeRows(previous, fresh, ["add-task"], false, "task"), fresh);
});

test("sign-in is over only when the page has left the login path, with or without a query", () => {
  const left = leftLogin("/auth?next=%2Ftasks", "http://127.0.0.1:3000");
  assert.equal(left(new URL("http://127.0.0.1:3000/auth?next=%2Ftasks")), false);
  assert.equal(left(new URL("http://127.0.0.1:3000/tasks")), true);
});
