import assert from "node:assert/strict";
import { test } from "node:test";

import { load } from "./helpers/load.js";

const m = await load(`
  export { createChatStore } from "#root/src/aiChat/store.js";
  export { createLongMemoryProvider } from "#root/src/aiChat/longMemory.js";
`);

const message = (prompt, answer) => ({
  id: "message-1",
  visible: true,
  finished: true,
  first: { role: "user", content: prompt },
  second: { role: "assistant", content: answer },
});

const repository = {
  loadIndex: async () => ({ index: { currentChat: "1", chats: [{ id: "1", name: "memory" }] }, rebuilt: false }),
  loadChat: async () => ({
    id: "1",
    name: "memory",
    creationDate: new Date(),
    provider: "test",
    options: {},
    messages: [message("I prefer TypeScript", "Noted")],
  }),
  saveIndex: async () => {},
  save: () => {},
  flush: async () => {},
  deleteChat: async () => {},
  deleteAll: async () => {},
};

test("LongMemory is opt-in and leaves the default store untouched", async () => {
  const store = m.createChatStore(repository);
  await store.load();
  assert.equal(await store.remember("1"), null);
  assert.equal(await store.recall({ text: "What language?", mode: "strict" }), null);
  await store.closeMemory();
});

test("an opted-in store remembers chats and recalls them through LongMemory", async () => {
  const memory = m.createLongMemoryProvider();
  const store = m.createChatStore(repository, memory);
  await store.load();

  const ingested = await store.remember("1", { user_id: "alice" });
  assert.equal(ingested.length, 2);

  const result = await store.recall({ text: "What language?", mode: "strict" });
  assert.ok(result.items.some((item) => item.node.content.raw === "I prefer TypeScript"));

  await store.closeMemory();
});

test("the LongMemory adapter ingests and recalls directly", async () => {
  const memory = m.createLongMemoryProvider();
  await memory.ingest({ user_id: "alice", text: "I prefer TypeScript" });
  const result = await memory.recall({ text: "What language?", mode: "strict" });
  assert.ok(result.items.some((item) => item.node.content.raw === "I prefer TypeScript"));
  await memory.close();
});
