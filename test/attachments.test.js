import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import { before, test } from "node:test";

import { load } from "./helpers/load.js";

const m = await load(`
  export * from "#root/src/classes/message.js";
  export * from "#root/src/helpers/fileProcessor.js";
`);

let folder;
before(() => (folder = globalThis.raycast.supportPath));
const write = async (name, data) => {
  await writeFile(`${folder}/${name}`, data);
  return `${folder}/${name}`;
};

test("an attached file's text is sent, not just its path", async () => {
  const path = await write("note.txt", "SECRET-CONTENT");
  const [message] = await m.messages_to_json([new m.Message({ role: "user", content: "summarize", files: [path] })]);
  assert.match(message.content, /SECRET-CONTENT[\s\S]*summarize$/);
});

test("a file name with shell syntax is read, not executed", async () => {
  const path = await write("$(touch pwned)`id`.txt", "harmless");
  const [file] = await m.cacheAttachments([path]);
  assert.match(file.content, /harmless/);
});

test("cached text survives the file being deleted", async () => {
  const path = await write("gone.txt", "kept");
  const [file] = await m.cacheAttachments([path]);
  await rm(path);
  assert.match((await m.readAttachment(file)).content, /kept/);
});

test("binary files are rejected instead of being sent as garbage", async () => {
  const path = await write("blob.bin", Buffer.from([1, 0, 2]));
  await assert.rejects(m.readAttachment(path), /not a text file/);
});

test("images are sent in each API's format, and refused by text-only models", async () => {
  const path = await write("shot.png", Buffer.from("png"));
  const chat = [new m.Message({ role: "user", content: "what is this", files: [path] })];

  const [openai] = await m.messages_to_json(chat, { imageFormat: "openai" });
  assert.equal(openai.content[0].image_url.url, "data:image/png;base64,cG5n");
  assert.deepEqual(openai.content[1], { type: "text", text: "what is this" });

  const [anthropic] = await m.messages_to_json(chat, { imageFormat: "anthropic" });
  assert.equal(anthropic.content[0].source.media_type, "image/png");

  await assert.rejects(m.messages_to_json(chat), /can't read images/);
});

test("web search results are sent with the question but not stored in it", () => {
  const pair = new m.MessagePair({ prompt: "question" });
  pair.webContext = "\n\nRESULTS";
  const [message] = m.pairs_to_messages([pair]);
  assert.equal(message.content, "question\n\nRESULTS");
  assert.equal(pair.first.content, "question");
});
