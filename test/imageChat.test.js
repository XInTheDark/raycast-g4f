import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

import { load } from "./helpers/load.js";

const m = await load(`export * from "#root/src/imageChat/store.js";`);

const message = (id, extra) => ({ id, prompt: "p", answer: "", finished: false, ...extra });

test("deleting the current image chat selects its neighbour, and never leaves none", () => {
  let data = m.defaultImageData();
  const first = data.currentChat;
  data = m.addImageChat(data, { ...m.createImageChat(), id: "second" });

  data = m.removeImageChat(data, "second");
  assert.equal(data.currentChat, first);
  data = m.removeImageChat(data, first);
  assert.equal(data.chats.length, 1);
  assert.equal(data.currentChat, data.chats[0].id);
});

test("a result for a deleted chat changes nothing", () => {
  const data = m.defaultImageData();
  assert.deepEqual(m.addMessage(data, "deleted", message(1)), data);
});

test("requests cut off by closing the command are marked as interrupted", () => {
  const data = m.defaultImageData();
  const loaded = m.markInterrupted(m.addMessage(data, data.currentChat, message(1)));
  assert.equal(loaded.chats[0].messages[0].finished, true);
  assert.match(loaded.chats[0].messages[0].error, /interrupted/);
});

test("images are saved under their chat and removed with it", async () => {
  const path = await m.saveImage("chat1", { data: Buffer.from("x"), extension: "jpg" });
  assert.ok(existsSync(path));
  await m.deleteChatImages("chat1");
  assert.ok(!existsSync(path));
});
