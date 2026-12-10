import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";

import { load } from "./helpers/load.js";
import { sendSSE, startServer } from "./helpers/server.js";

const m = await load(
  `
  export { init } from "#root/src/api/init.js";
  export { createChatStore } from "#root/src/aiChat/store.js";
  export { createRepository } from "#root/src/aiChat/repository.js";
  export { createChat, importChat, visibleMessages } from "#root/src/aiChat/model.js";
  export { sendMessage, resendMessage } from "#root/src/aiChat/generate.js";
  export { searchChats } from "#root/src/aiChat/search.js";
  export { customAPItoKey } from "#root/src/api/providers_custom.js";
`,
  { "tools/ddgs.js": "ddgs.js" }
);

const delta = (content) => ({ choices: [{ delta: { content } }] });
const state = globalThis.raycast;

let server;
let reply;
let provider;
let store;

before(async () => {
  server = await startServer((request, res) => reply(request, res));
  const api = { url: server.url, models: ["model-a"] };
  provider = m.customAPItoKey(api, "model-a");
  state.storage.set("customAPIs", JSON.stringify({ [server.url]: api }));
  state.storage.set("Preferences", JSON.stringify({ defaultProvider: provider, autoCheckForUpdates: false }));
  await m.init();
});
after(() => server.close());

beforeEach(async () => {
  for (const key of [...state.storage.keys()]) {
    if (key === "chatData" || key.startsWith("AIChat_")) state.storage.delete(key);
  }
  server.requests.length = 0;
  store = m.createChatStore(m.createRepository({ saveDelay: 1 }));
  await store.load();
});

const current = () => store.getSnapshot().chat;
const stored = (id) => JSON.parse(state.storage.get(`AIChat_${id}`) ?? "null");
const answer = (chat) => m.visibleMessages(chat)[0];
const addChat = async (name) => {
  await store.addChat(m.createChat({ name }));
  return current().id;
};

// A reply that sends one chunk and then waits until the test finishes it.
const heldReply = () => {
  let finish;
  let started;
  const firstChunk = new Promise((resolve) => (started = resolve));
  reply = (_, res) => {
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write(`data: ${JSON.stringify(delta("partial"))}\n\n`);
    finish = () => res.end(`data: ${JSON.stringify(delta(" done"))}\n\ndata: [DONE]\n\n`);
    started();
  };
  const arrived = async (id) => {
    await firstChunk;
    while (answer(store.getChat(id))?.second.content !== "partial") await new Promise((r) => setTimeout(r, 2));
  };
  return { arrived, finish: () => finish() };
};

test("a response is saved to its own chat after switching to another one", async () => {
  const first = current().id;
  const second = await addChat("second");
  await store.select(first);
  const held = heldReply();

  const sending = m.sendMessage(store, first, { text: "question" });
  await held.arrived(first);
  await store.select(second);
  held.finish();
  await sending;

  assert.equal(current().id, second);
  assert.equal(answer(stored(first)).second.content, "partial done");
  assert.equal(answer(stored(first)).finished, true);
  assert.equal(stored(second).name, "second");
  assert.deepEqual(m.visibleMessages(stored(second)), []);
});

test("deleting a chat during a response leaves nothing behind", async () => {
  const doomed = await addChat("doomed");
  const held = heldReply();
  const sending = m.sendMessage(store, doomed, { text: "question" });
  await held.arrived(doomed);

  await store.removeChats([doomed]);
  await sending;
  await store.flush();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(state.storage.has(`AIChat_${doomed}`), false);
  assert.ok(!store.getSnapshot().index.chats.some((x) => x.id === doomed));
});

test("stopping keeps the partial response", async () => {
  const id = current().id;
  const held = heldReply();
  const sending = m.sendMessage(store, id, { text: "question" });
  await held.arrived(id);

  store.runs.stop(id);
  await sending;

  assert.equal(answer(stored(id)).second.content, "partial");
  assert.equal(answer(stored(id)).finished, true);
  assert.equal(store.runs.isGenerating(id), false);
});

test("resending an older message keeps the newer ones", async () => {
  const id = current().id;
  let count = 0;
  reply = (_, res) => sendSSE(res, [delta(`answer ${++count}`)]);
  await m.sendMessage(store, id, { text: "one" });
  await m.sendMessage(store, id, { text: "two" });

  const oldest = m.visibleMessages(current())[1];
  await m.resendMessage(store, id, oldest.id, { text: "one, edited" });

  const saved = m.visibleMessages(stored(id)).map((x) => [x.first.content, x.second.content]);
  assert.deepEqual(saved, [
    ["two", "answer 2"],
    ["one, edited", "answer 3"],
  ]);
  // The newer exchange is not part of the history of the older message.
  assert.ok(!server.requests.at(-1).body.messages.some((x) => x.content === "two"));
});

test("a failure is recorded on the message, not as the model's words", async () => {
  const id = current().id;
  reply = (_, res) => {
    res.writeHead(500);
    res.end("broken");
  };
  await m.sendMessage(store, id, { text: "question" });

  assert.equal(answer(stored(id)).second.content, "");
  assert.match(answer(stored(id)).error, /500.*broken/);
});

test("a search requested by the model is run without rewriting the question", async () => {
  const id = current().id;
  store.updateChat(id, (chat) => ({ ...chat, options: { ...chat.options, webSearch: "auto" } }));
  reply = (_, res) =>
    sendSSE(res, [delta(server.requests.length === 1 ? "<web_search>cats</web_search>" : "Cats are great")]);

  await m.sendMessage(store, id, { text: "tell me about cats" });

  assert.equal(server.requests.length, 2);
  assert.match(server.requests[1].body.messages.at(-1).content, /^tell me about cats[\s\S]*results for cats/);
  assert.equal(answer(stored(id)).first.content, "tell me about cats");
  assert.equal(answer(stored(id)).second.content, "Cats are great");
});

test("a lost chat list is rebuilt from the saved chats", async () => {
  const id = await addChat("keep me");
  await store.flush();
  state.storage.delete("chatData");

  const reopened = m.createChatStore(m.createRepository());
  const { rebuilt } = await reopened.load();

  assert.equal(rebuilt, true);
  assert.ok(reopened.getSnapshot().index.chats.some((x) => x.id === id && x.name === "keep me"));
});

test("deleting every chat leaves one new empty chat", async () => {
  await addChat("a");
  await addChat("b");
  await store.clearAll();

  const { index } = store.getSnapshot();
  assert.equal(index.chats.length, 1);
  assert.deepEqual(
    [...state.storage.keys()].filter((key) => key.startsWith("AIChat_")),
    [`AIChat_${index.currentChat}`]
  );
});

test("search returns the newest matches from every chat", () => {
  const chat = (id, date) => ({
    id,
    name: "needle",
    creationDate: date,
    messages: [],
  });
  const chats = Array.from({ length: 120 }, (_, i) => chat(`${i}`, new Date(2026, 0, 1, 0, i)));
  const results = m.searchChats(chats, "needle", 5);
  assert.deepEqual(
    results.map((x) => x.chat.id),
    ["119", "118", "117", "116", "115"]
  );
});

test("importing rejects data that is not a chat", () => {
  assert.throws(() => m.importChat('{"name": "x"}'), /not an exported chat/);
  assert.throws(() => m.importChat("nonsense"));
});

test("chats saved by the previous version still open and continue", async () => {
  const old = {
    name: "Old chat",
    creationDate: "2025-12-01T10:00:00.000Z",
    id: "1764583200000",
    provider: "Nexra_gpt-4o",
    options: { creativity: "0.7", webSearch: "off" },
    systemPrompt: "Be brief",
    messages: [
      {
        first: { role: "user", content: "old question" },
        second: { role: "assistant", content: "old answer" },
        creationDate: "2025-12-01T10:00:00.000Z",
        id: 1764583200001,
        finished: true,
        visible: true,
        files: [{ path: "/gone/report.txt", content: "---\nFile: /gone/report.txt\n\nREPORT", mtime: 1 }],
        metadata: { elapsed: 1, chars: 10, charPerSec: "10.0" },
      },
      {
        first: { role: "user", content: "Be brief" },
        second: { role: "assistant", content: "Understood." },
        creationDate: "2025-12-01T10:00:00.000Z",
        id: 1764583200000,
        finished: false,
        visible: false,
      },
    ],
    draft: "",
  };
  state.storage.set(`AIChat_${old.id}`, JSON.stringify(old));
  state.storage.set(
    "chatData",
    JSON.stringify({ currentChat: old.id, chats: [{ id: old.id, name: old.name, creationDate: old.creationDate }] })
  );
  state.preferences = {};
  const reopened = m.createChatStore(m.createRepository());
  await reopened.load();

  const chat = reopened.getSnapshot().chat;
  assert.equal(chat.name, "Old chat");
  assert.equal(chat.provider, provider);
  assert.equal(answer(chat).error, undefined);

  reply = (_, res) => sendSSE(res, [delta("new answer")]);
  await m.sendMessage(reopened, old.id, { text: "new question" });
  assert.deepEqual(
    server.requests.at(-1).body.messages.map((x) => x.content),
    ["Be brief", "Understood.", "---\nFile: /gone/report.txt\n\nREPORT\n\nold question", "old answer", "new question"]
  );
});
