/// Work done after a response: naming new chats, deleting inactive ones, checking for updates.

import { Message, format_chat_to_prompt, pairs_to_messages } from "../classes/message.js";
import { Preferences } from "../api/preferences.js";
import { Storage } from "../api/storage.js";
import * as providers from "../api/providers.js";
import { generateResponseSync } from "../api/response.js";
import { autoCheckForUpdates } from "../helpers/update.jsx";
import { visibleMessages } from "./model.js";

const PRUNE_INTERVAL = 30 * 60 * 1000;

const nameChat = async (store, chatId) => {
  const chat = store.getChat(chatId);
  if (!Preferences["smartChatNaming"] || visibleMessages(chat).length !== 1) return;

  const transcript = format_chat_to_prompt(pairs_to_messages(visibleMessages(chat))).substring(0, 4000);
  const prompt =
    "Below is a conversation between the user and the assistant. Give a concise name for this chat. " +
    `Output ONLY the name of the chat (WITHOUT quotes) and NOTHING else.\n\n${transcript}`;
  const info = providers.get_provider_info(chat.provider);
  const reply = await generateResponseSync(info, [new Message({ role: "user", content: prompt })]);

  const name = reply
    .replace(/<thinking>[\s\S]*?<\/thinking>/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .substring(0, 80);
  if (name) store.updateChat(chatId, (current) => ({ ...current, name }));
};

export const pruneInactiveChats = async (store) => {
  const limit = Number(Preferences["inactiveDuration"]) * 60 * 60 * 1000;
  const now = Date.now();
  if (!limit || now - Number(await Storage.read("lastPruneChatsTime", 0)) < PRUNE_INTERVAL) return;
  await Storage.write("lastPruneChatsTime", JSON.stringify(now));

  const { index } = store.getSnapshot();
  const inactive = [];
  for (const entry of index.chats) {
    if (entry.pinned || entry.id === index.currentChat || store.runs.isGenerating(entry.id)) continue;
    const chat = await store.loadChat(entry.id);
    const lastActive = visibleMessages(chat)[0]?.creationDate ?? chat.creationDate;
    if (now - new Date(lastActive).getTime() >= limit) inactive.push(entry.id);
  }
  if (inactive.length > 0) await store.removeChats(inactive);
};

// None of this is essential, so a failure is only logged.
export const afterResponse = async (store, chatId) => {
  for (const task of [() => nameChat(store, chatId), () => pruneInactiveChats(store), autoCheckForUpdates]) {
    try {
      await task();
    } catch (e) {
      console.log(e);
    }
  }
};
