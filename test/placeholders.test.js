import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { load } from "./helpers/load.js";

const m = await load(`export * from "#root/src/helpers/placeholders.js";`);
const state = globalThis.raycast;
const marker = `${state.supportPath}/executed`;

beforeEach(() => {
  state.confirm = false;
  state.clipboard = "";
});

test("fills in placeholders, with modifiers", async () => {
  state.clipboard = " clip ";
  assert.equal(await m.expandPlaceholders("{input|uppercase}: {clipboard|trim}", "abc"), "ABC: clip");
});

test("braces that are not placeholders are left alone", async () => {
  const prompt = 'Reply as JSON like {"a": {"b": 1}} with function f() { return {constructor}; } and { unclosed';
  assert.equal(await m.expandPlaceholders(prompt, ""), prompt);
});

test("echo does not run a shell", async () => {
  const text = `$(touch ${marker})\`touch ${marker}\``;
  assert.equal(await m.expandPlaceholders("{echo|{input}}", text), text);
  assert.equal(existsSync(marker), false);
});

test("a shell command written by the user runs without asking", async () => {
  assert.equal(await m.expandPlaceholders("{shell|echo hello}", ""), "hello");
});

test("a shell command containing selected or copied text needs confirmation", async () => {
  state.clipboard = `; touch ${marker}`;
  await assert.rejects(m.expandPlaceholders("{shell|echo {clipboard}}", ""), /not run/);
  assert.equal(existsSync(marker), false);

  state.confirm = true;
  assert.equal(await m.expandPlaceholders("{shell|echo {input}}", "ok"), "ok");
});

test("substituted text cannot turn a placeholder into a command", async () => {
  state.clipboard = `shell|touch ${marker}`;
  assert.equal(await m.expandPlaceholders("{{clipboard}}", ""), `{shell|touch ${marker}}`);
  assert.equal(existsSync(marker), false);
});
