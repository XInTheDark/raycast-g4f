/// Full-text search over chats.

import { visibleMessages } from "./model.js";

const CONTEXT = 40;

const preview = (text, index, length) => {
  const start = Math.max(0, index - CONTEXT);
  const end = Math.min(text.length, index + length + CONTEXT);
  const excerpt = text.substring(start, end).replace(/\n/g, " ");
  return `${start > 0 ? "..." : ""}${excerpt}${end < text.length ? "..." : ""}`;
};

const searchChat = (chat, query) => {
  const results = [];
  const match = (text, type, date, messageId = null) => {
    const index = text.toLowerCase().indexOf(query);
    if (index === -1) return;
    const key = `${chat.id}-${messageId ?? "name"}-${type}`;
    results.push({ key, chat, type, date: new Date(date), preview: preview(text, index, query.length) });
  };

  match(chat.name, "chat", chat.creationDate);
  for (const message of visibleMessages(chat)) {
    match(message.first.content, "user", message.creationDate, message.id);
    match(message.second.content, "assistant", message.creationDate, message.id);
  }
  return results;
};

// The newest matches across all chats.
export const searchChats = (chats, text, limit = 50) => {
  const query = text.trim().toLowerCase();
  if (query.length < 2) return [];
  return chats
    .flatMap((chat) => searchChat(chat, query))
    .sort((a, b) => b.date - a.date)
    .slice(0, limit);
};
