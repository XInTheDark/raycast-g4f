/// Generating the response to one message of one chat.

import { showToast, Toast } from "@raycast/api";

import { MessagePair } from "../classes/message.js";
import * as providers from "../api/providers.js";
import { generateChatResponse } from "../api/response.js";
import { getFormattedWebResult, parseSearchQuery, webTokenEnd } from "../api/tools/web.jsx";
import { cacheAttachments } from "../helpers/fileProcessor.js";
import { responseStats } from "../helpers/stats.js";
import throttle, { AIChatDelayFunction } from "../helpers/throttle.js";
import { addMessage, findMessage, historyUpTo, patchMessage } from "./model.js";
import { afterResponse } from "./maintenance.js";

const searchMode = (chat) => {
  const info = providers.get_provider_info(chat.provider);
  // Providers with their own search are given the setting instead.
  return providers.has_native_web_search(info.provider) ? "off" : chat.options.webSearch;
};

// Stream one response. Stops early, returning the query, if the model asks for a web search.
const streamResponse = async (chat, signal, onText, allowSearch) => {
  let text = "";
  for await (const chunk of generateChatResponse(chat, null, {}, { signal })) {
    text += chunk;
    onText(text);
    // Only the new part needs to be checked for the end of a search request.
    if (allowSearch && text.slice(-(chunk.length + webTokenEnd.length)).includes(webTokenEnd)) {
      const query = parseSearchQuery(text);
      if (query) return { text, query };
    }
  }
  return { text, query: allowSearch ? parseSearchQuery(text) : null };
};

const respond = async ({ store, chatId, messageId, signal, onText }) => {
  const addSearchResults = async (query) => {
    const webContext = await getFormattedWebResult(query);
    store.updateChat(chatId, (chat) => patchMessage(chat, messageId, { webContext }));
  };
  const history = () => historyUpTo(store.getChat(chatId), messageId);

  const mode = searchMode(store.getChat(chatId));
  if (mode === "always") await addSearchResults(findMessage(store.getChat(chatId), messageId).first.content);

  let result = await streamResponse(history(), signal, onText, mode === "auto");
  if (result.query && !signal.aborted) {
    onText("");
    await addSearchResults(result.query);
    result = await streamResponse(history(), signal, onText, false);
  }
  return result.text;
};

export const generate = async (store, chatId, messageId) => {
  const controller = store.runs.start(chatId, messageId);
  const isLatest = () => store.runs.isLatest(messageId, controller);
  const patch = (changes) => isLatest() && store.updateChat(chatId, (chat) => patchMessage(chat, messageId, changes));
  patch({ response: "", finished: false, error: undefined, webContext: undefined, metadata: undefined });

  const toast = await showToast({ style: Toast.Style.Animated, title: "Response loading" });
  const start = Date.now();
  let response = "";
  const update = throttle(
    (text) => {
      patch({ response: text });
      toast.message = responseStats(text, start).message;
    },
    { delayFunction: AIChatDelayFunction() }
  );

  let error;
  try {
    await respond({
      store,
      chatId,
      messageId,
      signal: controller.signal,
      onText: (text) => update((response = text)),
    });
  } catch (e) {
    console.log(e);
    error = e.message;
  }

  // A newer run for this message has taken over, or the chat was deleted.
  if (!isLatest() || !store.getChat(chatId)) return;
  update.flush();

  const { elapsed, charPerSec, message } = responseStats(response, start);
  const metadata = { elapsed, chars: response.length, charPerSec };
  patch({ response, finished: true, error, metadata });
  store.runs.finish(messageId, controller);
  await store.flush(chatId);

  if (error) await showToast(Toast.Style.Failure, "Response failed", error);
  else {
    await showToast(Toast.Style.Success, "Response finished", message);
    await afterResponse(store, chatId);
  }
};

export const sendMessage = async (store, chatId, { text, files = [] }) => {
  if (!store.getChat(chatId) || (!text && files.length === 0)) return;

  const message = new MessagePair({ prompt: text, files: await cacheAttachments(files) });
  store.updateChat(chatId, (chat) => ({ ...addMessage(chat, message), draft: "" }));
  await store.flush(chatId);
  await generate(store, chatId, message.id);
};

// Generate the response again, optionally after editing the message.
export const resendMessage = async (store, chatId, messageId, { text, files } = {}) => {
  const changes = { creationDate: new Date() };
  const message = findMessage(store.getChat(chatId), messageId);
  if (!message) return;

  if (text) changes.first = { ...message.first, content: text };
  if (files) changes.files = await cacheAttachments(files);
  store.updateChat(chatId, (chat) => patchMessage(chat, messageId, changes));
  await generate(store, chatId, messageId);
};
