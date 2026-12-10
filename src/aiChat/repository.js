/// Persistence of AI Chat: one entry per chat plus the index.
/// Every chat is written under its own id, and writes of a streaming chat are batched.

import { Storage } from "../api/storage.js";
import { toIndexEntry, orderChats } from "./chatIndex.js";
import { isValidChat } from "./model.js";

const INDEX_KEY = "chatData";
const CHAT_PREFIX = "AIChat_";
const chatKey = (id) => `${CHAT_PREFIX}${id}`;
const backupKey = (id) => `corruptChat_${id}`;

const parse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

// Repairs a chat whose JSON was cut off, dropping a message that was only partly written.
const recover = async (raw) => {
  // The package nests its default export differently depending on how it is bundled.
  const exported = (await import("untruncate-json")).default;
  const untruncate = exported.default ?? exported;
  try {
    const chat = JSON.parse(untruncate(raw));
    return { ...chat, messages: chat.messages.filter((x) => isValidChat({ name: "", messages: [x] })) };
  } catch {
    return null;
  }
};

const readStoredChats = async () => {
  const items = await Storage.localStorage_list();
  return Object.entries(items)
    .filter(([key]) => key.startsWith(CHAT_PREFIX))
    .map(([, value]) => parse(value))
    .filter(isValidChat)
    .sort((a, b) => new Date(a.creationDate) - new Date(b.creationDate));
};

// Returns the index, rebuilding it from the stored chats if it is missing or unreadable.
const loadIndex = async () => {
  const raw = await Storage.read(INDEX_KEY);
  const index = raw ? parse(raw) : null;
  if (Array.isArray(index?.chats)) return { index, rebuilt: false };

  const chats = await readStoredChats();
  const rebuilt = { currentChat: chats[chats.length - 1]?.id, chats: orderChats(chats.map(toIndexEntry)) };
  return { index: rebuilt, rebuilt: chats.length > 0 };
};

// Returns the chat, or null if there is none. Unreadable data is backed up before being recovered.
const readChat = async (id, onDamaged) => {
  const raw = await Storage.read(chatKey(id));
  if (!raw) return null;

  const chat = parse(raw);
  if (isValidChat(chat)) return chat;

  await Storage.write(backupKey(id), raw);
  const recovered = await recover(raw);
  const usable = isValidChat(recovered) ? recovered : null;
  onDamaged?.(usable);
  return usable;
};

export const createRepository = ({ saveDelay = 3000, onDamaged } = {}) => {
  const pending = new Map(); // chat id -> { chat, timer }

  const write = async (id) => {
    const entry = pending.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(id);
    await Storage.write(chatKey(id), JSON.stringify(entry.chat));
  };

  const discard = async (id) => {
    clearTimeout(pending.get(id)?.timer);
    pending.delete(id);
    await Storage.delete(chatKey(id));
    await Storage.delete(backupKey(id));
  };

  return {
    loadIndex,
    saveIndex: async (index) => await Storage.write(INDEX_KEY, JSON.stringify(index)),
    loadChat: async (id) => pending.get(id)?.chat ?? (await readChat(id, onDamaged)),

    // Save soon. Later calls replace the data but don't postpone the write.
    save: (chat) => {
      const entry = pending.get(chat.id);
      if (entry) entry.chat = chat;
      else pending.set(chat.id, { chat, timer: setTimeout(() => write(chat.id), saveDelay) });
    },
    flush: async (id = null) => {
      await Promise.all((id ? [id] : [...pending.keys()]).map(write));
    },

    deleteChat: discard,
    deleteAll: async (ids) => {
      const stored = Object.keys(await Storage.localStorage_list())
        .filter((key) => key.startsWith(CHAT_PREFIX))
        .map((key) => key.slice(CHAT_PREFIX.length));
      await Promise.all([...new Set([...ids, ...stored, ...pending.keys()])].map(discard));
    },
  };
};
