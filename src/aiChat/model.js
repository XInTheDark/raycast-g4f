/// The AI Chat data model. All functions are pure and copy only what they change.
/// A chat's `messages` are MessagePairs, newest first, with invisible system messages at the end.

import { MessagePair, nextMessageId } from "../classes/message.js";
import * as providers from "../api/providers.js";
import { systemResponse, web_search_mode, webSystemPrompt } from "../api/tools/web.jsx";

const startingMessages = ({ systemPrompt = "", provider, webSearch = "off" }) => {
  const info = providers.providers_info[provider];
  const searchesItself = providers.has_native_web_search(info?.provider);
  if (!searchesItself && ["auto", "always"].includes(webSearch)) {
    systemPrompt = `${systemPrompt}\n\n${webSystemPrompt}`;
  }
  if (!systemPrompt) return [];
  return [new MessagePair({ prompt: systemPrompt, answer: systemResponse, visible: false, finished: true })];
};

export const createChat = ({
  name = "New Chat",
  provider = providers.default_provider_string("aiChat"),
  options = { creativity: "0.7", webSearch: web_search_mode("chat") },
  systemPrompt = "",
  messages = [],
} = {}) => ({
  id: Date.now().toString(), // Raycast expects a string for dropdown values
  name,
  creationDate: new Date(),
  provider,
  options,
  systemPrompt,
  messages: [...messages, ...startingMessages({ systemPrompt, provider, webSearch: options.webSearch })],
  draft: "",
});

// Change settings, rebuilding the system message if anything it depends on changed.
export const applySettings = (chat, { name, provider, options, systemPrompt }) => {
  const next = { ...chat, name, provider, options, systemPrompt };
  const unchanged =
    chat.systemPrompt === systemPrompt && chat.provider === provider && chat.options.webSearch === options.webSearch;
  if (unchanged) return next;

  const visible = chat.messages.filter((x) => x.visible);
  next.messages = [...visible, ...startingMessages({ systemPrompt, provider, webSearch: options.webSearch })];
  return next;
};

export const findMessage = (chat, messageId) => chat?.messages.find((x) => x.id === messageId);

export const addMessage = (chat, message) => ({ ...chat, messages: [message, ...chat.messages] });

export const patchMessage = (chat, messageId, { response, ...patch }) => ({
  ...chat,
  messages: chat.messages.map((x) => {
    if (x.id !== messageId) return x;
    const second = response === undefined ? x.second : { ...x.second, content: response };
    return { ...x, ...patch, second };
  }),
});

export const removeMessage = (chat, messageId) => ({
  ...chat,
  messages: chat.messages.filter((x) => x.id !== messageId),
});

// The chat as it was when `messageId` was its newest message.
export const historyUpTo = (chat, messageId) => ({
  ...chat,
  messages: chat.messages.slice(chat.messages.findIndex((x) => x.id === messageId)),
});

export const visibleMessages = (chat) => chat?.messages.filter((x) => x.visible) ?? [];

// Responses don't outlive the command, so one still unfinished when loaded was cut off.
export const markInterrupted = (chat) => ({
  ...chat,
  messages: chat.messages.map((x) =>
    x.visible && x.finished === false ? { ...x, finished: true, error: x.error ?? "The response was interrupted" } : x
  ),
});

export const isValidChat = (chat) =>
  typeof chat?.name === "string" &&
  Array.isArray(chat.messages) &&
  chat.messages.every((x) => typeof x?.first?.content === "string" && typeof x?.second?.content === "string");

// Turn pasted JSON into a chat that is safe to store. Throws if it isn't one.
export const importChat = (json) => {
  const data = JSON.parse(json);
  if (!isValidChat(data)) throw new Error("This is not an exported chat");

  const known = providers.providers_info[data.provider];
  return {
    ...data,
    id: Date.now().toString(),
    provider: known ? data.provider : providers.default_provider_string("aiChat"),
    options: { creativity: "0.7", webSearch: "off", ...data.options },
    messages: data.messages.map((x) => ({ visible: true, finished: true, id: nextMessageId(), ...x })),
  };
};

// Older versions could give two messages the same id, so that changing one changed both.
export const withUniqueIds = (chat) => {
  const seen = new Set();
  const messages = chat.messages.map((x) => {
    const message = seen.has(x.id) || x.id === undefined ? { ...x, id: nextMessageId() } : x;
    seen.add(message.id);
    return message;
  });
  return { ...chat, messages };
};
