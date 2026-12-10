/// Runs a chat through a provider. Providers are async generators of incremental text chunks;
/// failures are thrown, never returned as response text.

import * as providers from "./providers.js";
import { pairs_to_messages } from "#root/src/classes/message.js";

/**
 * @param {Object} info - Provider info object (contains provider, model, etc.)
 * @param {Array} chat - Array of messages
 * @param {Object} options - Overrides for the options in `info`
 * @param {{ signal?: AbortSignal }} [extra] - the signal stops generation and cancels the request
 * @returns {AsyncGenerator<string>}
 */
export const generateResponse = async function* (info, chat, options = {}, { signal } = {}) {
  const merged = { ...providers.get_options_from_info(info), ...options };
  let received = false;

  try {
    for await (const chunk of info.provider.generate(chat, merged, { signal })) {
      if (signal?.aborted) return;
      if (!chunk) continue;
      received = true;
      yield chunk;
    }
  } catch (error) {
    if (signal?.aborted) return;
    throw error;
  }

  if (!received && !signal?.aborted) throw new Error("The model returned an empty response");
};

export const generateResponseSync = async (info, chat, options = {}, extra = {}) => {
  let response = "";
  for await (const chunk of generateResponse(info, chat, options, extra)) response += chunk;
  return response;
};

/**
 * Format a chat object from AI Chat and generate a response for it.
 *
 * @param {Object} currentChat - The chat object
 * @param {string|null} query - Optional query to append
 */
export const generateChatResponse = async function* (currentChat, query = null, options = {}, extra = {}) {
  const info = providers.get_provider_info(currentChat.provider);
  const chat = pairs_to_messages(currentChat.messages, query);
  const merged = { ...providers.get_options_from_info(info, currentChat.options), ...options };

  yield* generateResponse(info, chat, merged, extra);
};

export const generateChatResponseSync = async (currentChat, query = null, options = {}, extra = {}) => {
  let response = "";
  for await (const chunk of generateChatResponse(currentChat, query, options, extra)) response += chunk;
  return response;
};
