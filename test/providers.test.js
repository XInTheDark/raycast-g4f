import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { load } from "./helpers/load.js";
import { sendJSON, sendSSE, startServer } from "./helpers/server.js";

const delta = (content) => ({ choices: [{ delta: { content } }] });

const m = await load(`
  export * from "#root/src/api/streams.js";
  export * from "#root/src/api/response.js";
  export { init } from "#root/src/api/init.js";
  export { get_provider_info, get_provider_string } from "#root/src/api/providers.js";
  export { customAPItoKey } from "#root/src/api/providers_custom.js";
  export { Message, MessagePair } from "#root/src/classes/message.js";
  export { Preferences } from "#root/src/api/preferences.js";
`);

let server;
let reply;
const chatFor = (api, options = { creativity: "0.3" }) => ({
  provider: m.customAPItoKey(api, "model-a"),
  options,
  messages: [new m.MessagePair({ prompt: "hi" })],
});
const collect = async (generator) => {
  let text = "";
  for await (const chunk of generator) text += chunk;
  return text;
};

before(async () => {
  server = await startServer((request, res, count) => reply(request, res, count));
  const apis = {
    [`${server.url}/openai`]: { url: `${server.url}/openai`, apiKey: "test-key", models: ["model-a"] },
    [`${server.url}/anthropic`]: {
      url: `${server.url}/anthropic`,
      apiKey: "test-key",
      type: "Anthropic",
      models: ["model-a"],
    },
  };
  globalThis.raycast.storage.set("customAPIs", JSON.stringify(apis));
  globalThis.raycast.storage.set(
    "Preferences",
    JSON.stringify({ defaultProvider: "Nexra_gpt-4o", commandOptions: { askAI: { commandProvider: "Phind_x" } } })
  );
  await m.init();
});
after(() => server.close());

test("multi-byte characters split between network chunks survive", async () => {
  const bytes = new TextEncoder().encode('data: {"a":"中文 ✓"}\n');
  const body = (async function* () {
    for (const byte of bytes) yield Uint8Array.of(byte);
  })();
  const events = [];
  for await (const event of m.readSSE(body)) events.push(event);
  assert.deepEqual(events, [{ a: "中文 ✓" }]);
});

describe("custom APIs", () => {
  const openai = () => ({ url: `${server.url}/openai` });

  test("streams a response and sends the chosen creativity", async () => {
    reply = (_, res) => sendSSE(res, [delta("Hel"), delta("lo")]);
    assert.equal(await collect(m.generateChatResponse(chatFor(openai()))), "Hello");

    const { url, headers, body } = server.requests.at(-1);
    assert.equal(url, "/openai/chat/completions");
    assert.equal(headers.authorization, "Bearer test-key");
    assert.equal(body.temperature, 0.3);
  });

  test("retries without temperature when the model rejects it", async () => {
    reply = (request, res) =>
      request.body.temperature === undefined
        ? sendSSE(res, [delta("ok")])
        : sendJSON(res, 400, { error: { message: "Unsupported value: temperature" } });
    assert.equal(await collect(m.generateChatResponse(chatFor(openai()))), "ok");
  });

  test("throws API errors instead of returning them as the answer", async () => {
    reply = (_, res) => sendJSON(res, 401, { error: { message: "bad key" } });
    await assert.rejects(collect(m.generateChatResponse(chatFor(openai()))), /401.*bad key/);
  });

  test("throws errors sent in the middle of a stream", async () => {
    reply = (_, res) => sendSSE(res, [delta("a"), { error: { message: "overloaded" } }]);
    await assert.rejects(collect(m.generateChatResponse(chatFor(openai()))), /overloaded/);
  });

  test("treats an empty reply as a failure", async () => {
    reply = (_, res) => sendSSE(res, []);
    await assert.rejects(collect(m.generateChatResponse(chatFor(openai()))), /empty response/);
  });

  test("aborting ends the stream quietly and closes the request", async () => {
    let closed;
    const requestClosed = new Promise((resolve) => (closed = resolve));
    reply = (_, res) => {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write(`data: ${JSON.stringify(delta("first"))}\n\n`);
      res.on("close", closed);
    };

    const controller = new AbortController();
    let text = "";
    for await (const chunk of m.generateChatResponse(chatFor(openai()), null, {}, { signal: controller.signal })) {
      text += chunk;
      controller.abort();
    }
    assert.equal(text, "first");
    await requestClosed;
  });

  test("an Anthropic API uses the Messages format", async () => {
    reply = (_, res) =>
      sendSSE(res, [
        { type: "message_start" },
        { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "hmm" } },
        { type: "content_block_delta", delta: { type: "text_delta", text: "answer" } },
      ]);
    const text = await collect(m.generateChatResponse(chatFor({ url: `${server.url}/anthropic` })));
    assert.equal(text, "<thinking>\nhmm\n</thinking>\n\nanswer");

    const { url, headers, body } = server.requests.at(-1);
    assert.equal(url, "/anthropic/messages");
    assert.equal(headers["x-api-key"], "test-key");
    assert.equal(headers.authorization, undefined);
    assert.ok(body.max_tokens > 0);
  });
});

describe("removed providers", () => {
  test("saved choices are migrated", () => {
    assert.equal(m.Preferences.defaultProvider, "Pollinations_openai-fast");
    assert.equal(m.Preferences.commandOptions.askAI.commandProvider, "");
  });

  test("a chat on a removed built-in provider falls back to the default", () => {
    assert.equal(m.get_provider_string("DeepInfra_deepseek-r1"), "Pollinations_openai-fast");
  });

  test("a renamed model keeps the same provider", () => {
    assert.equal(m.get_provider_string("Google Gemini_gemini-3-pro"), "Google Gemini_gemini-3.1-pro");
  });

  test("a deleted custom API is never silently replaced by a public one", () => {
    const missing = m.customAPItoKey({ url: "https://gone.example" }, "x");
    assert.throws(() => m.get_provider_string(missing), /no longer available/);
  });
});
