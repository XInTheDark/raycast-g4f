import assert from "node:assert/strict";
import { test } from "node:test";

import { load } from "./helpers/load.js";

const m = await load(`
  export * from "#root/src/aiCommand/prompt.js";
  export { init } from "#root/src/api/init.js";
  export { Preferences } from "#root/src/api/preferences.js";
`);
await m.init();

test("a command runs immediately only when it has the input it needs", () => {
  const run = m.canRunImmediately;
  assert.equal(run({ useSelected: true, selected: "text" }), true);
  assert.equal(run({ useSelected: true, selected: "text", requireQuery: true }), false);
  assert.equal(run({ useSelected: true, selected: "text", requireQuery: true, argQuery: "why" }), true);
  assert.equal(run({ useSelected: true, selected: null }), false);
  assert.equal(run({ argQuery: "hi" }), true);
  assert.equal(run({ argQuery: "hi", forceShowForm: true }), false);
});

test("the input is instructions, selection and query, each once", () => {
  assert.equal(m.buildPrimaryQuery({ context: "Summarize", selected: "text", argQuery: "" }), "Summarize\n\ntext");
});

test("a command restricted to a model uses it", () => {
  assert.equal(m.resolveProvider("", ["Google Gemini_pro"]).key, "Google Gemini_pro");
  assert.equal(m.resolveProvider("", null).key, "Pollinations_openai-fast");
});
