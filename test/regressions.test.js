// Problems found in review of the rewrite.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, rm, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";

import { load } from "./helpers/load.js";
import { sendSSE, startServer } from "./helpers/server.js";

const m = await load(`
  export * from "#root/src/classes/message.js";
  export * from "#root/src/aiChat/model.js";
  export { createRepository } from "#root/src/aiChat/repository.js";
  export { createChatStore } from "#root/src/aiChat/store.js";
  export { toGeminiContents, GeminiProvider } from "#root/src/api/Providers/google_gemini.js";
  export { newScreenshotPath } from "#root/src/helpers/screenshots.js";
  export { getAIPresets } from "#root/src/helpers/presets.jsx";
  export { init } from "#root/src/api/init.js";
  export { Preferences } from "#root/src/api/preferences.js";
`);

const state = globalThis.raycast;
let server;
before(async () => {
  server = await startServer((_, res) => sendSSE(res, [{ candidates: [{ content: { parts: [{ text: "ok" }] } }] }]));
  await m.init();
});
after(() => server.close());

const user = (content, files) => new m.Message({ role: "user", content, files });

test("an attachment that can't be read only fails the message being sent", async () => {
  const gone = `${state.supportPath}/gone.png`;
  const archive = `${state.supportPath}/data.zip`;
  await writeFile(archive, Buffer.from([0, 1]));
  const old = user("look", [gone, archive]);

  const [first] = await m.messages_to_json([old, user("and now?")], { imageFormat: "openai" });
  assert.match(first.content, /gone\.png is not included[\s\S]*data\.zip is not included[\s\S]*look$/);
  const contents = await m.toGeminiContents([user("look", [gone]), user("and now?")]);
  assert.match(contents[0].parts[0].text, /gone\.png is not included/);

  await assert.rejects(m.messages_to_json([old], { imageFormat: "openai" }), /ENOENT/);
});

test("an image in the history doesn't block a text-only model", async () => {
  const path = `${state.supportPath}/shot.png`;
  await writeFile(path, "png");
  const [first] = await m.messages_to_json([user("what is this", [path]), user("thanks")]);
  assert.match(first.content, /shot\.png is not included: This model can't read images/);
});

test("Gemini only searches when asked to", async (t) => {
  m.Preferences.GeminiAPIKeys = "test-key";
  m.Preferences.webSearch = "auto";
  const bodies = [];
  const { getGlobalDispatcher, MockAgent, setGlobalDispatcher } = await import("undici");
  const previous = getGlobalDispatcher();
  const agent = new MockAgent();
  agent.disableNetConnect();
  setGlobalDispatcher(agent);
  t.after(() => setGlobalDispatcher(previous));
  // fetch passes its own dispatcher only for proxies and unlimited requests.
  agent
    .get("https://generativelanguage.googleapis.com")
    .intercept({ path: () => true, method: "POST" })
    .reply(200, (request) => {
      bodies.push(JSON.parse(request.body));
      return `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "ok" }] } }] })}\n\n`;
    })
    .times(2);

  for (const webSearch of ["off", "auto"]) {
    for await (const chunk of m.GeminiProvider.generate([user("hi")], { model: "flash", webSearch })) assert.ok(chunk);
  }
  assert.equal(bodies[0].tools, undefined);
  assert.ok(bodies[1].tools.some((tool) => tool.googleSearch));
});

test("each screenshot gets its own file, and only the newest are kept", async () => {
  const paths = [];
  for (let i = 0; i < 25; i++) {
    const path = await m.newScreenshotPath();
    await writeFile(path, "x");
    paths.push(path);
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  assert.equal(new Set(paths).size, 25);
  assert.equal((await readdir(`${state.supportPath}/screenshots`)).length, 20);
  assert.ok(existsSync(paths.at(-1)));
  await rm(`${state.supportPath}/screenshots`, { recursive: true });
});

test("a renamed model is updated in stored chats and presets", async () => {
  state.storage.set("AIPresets", JSON.stringify([{ name: "p", provider: "Google Gemini_gemini-3-pro" }]));
  assert.equal((await m.getAIPresets())[0].provider, "Google Gemini_gemini-3.1-pro");

  const chat = { name: "g", id: "7", provider: "Google Gemini_gemini-3-pro", options: {}, messages: [] };
  state.storage.set("AIChat_7", JSON.stringify(chat));
  state.storage.set("chatData", JSON.stringify({ currentChat: "7", chats: [{ id: "7", name: "g" }] }));
  const store = m.createChatStore(m.createRepository());
  await store.load();
  assert.equal(store.getSnapshot().chat.provider, "Google Gemini_gemini-3.1-pro");
});

test("a chat cut off while being written is repaired", async () => {
  const message = (text) => ({ first: { content: text }, second: { content: "answer" }, id: text });
  const full = JSON.stringify({ name: "cut", id: "9", messages: [message("kept"), message("lost")] });
  state.storage.set("AIChat_9", full.slice(0, full.indexOf('"lost"') + 3));

  const damaged = [];
  const chat = await m.createRepository({ onDamaged: (x) => damaged.push(x) }).loadChat("9");

  assert.deepEqual(
    chat.messages.map((x) => x.first.content),
    ["kept"]
  );
  assert.equal(damaged.length, 1);
  assert.ok(state.storage.has("corruptChat_9"));
});

test("message ids are unique, including ones already stored twice", () => {
  const pairs = Array.from({ length: 100 }, () => new m.MessagePair({ prompt: "x" }));
  assert.equal(new Set(pairs.map((x) => x.id)).size, 100);

  const chat = m.withUniqueIds({ messages: [{ id: 1 }, { id: 1 }] });
  assert.notEqual(chat.messages[0].id, chat.messages[1].id);
});
