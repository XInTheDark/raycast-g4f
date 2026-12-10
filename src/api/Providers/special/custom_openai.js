/// User-configured APIs, either OpenAI-compatible or Anthropic.

import fetch from "#root/src/api/fetch.js";
import { httpError } from "#root/src/api/http_error.js";
import { readSSE } from "#root/src/api/streams.js";
import { messages_to_json } from "#root/src/classes/message.js";
import { openAIChunk, postCompletion } from "../openai_compatible.js";
import { anthropicChunks, anthropicBody } from "./anthropic.js";

const trimSlashes = (url) => url.replace(/\/+$/, "");

const getHeaders = (apiKey, type) => {
  const auth =
    type === "Anthropic"
      ? { "anthropic-version": "2023-06-01", ...(apiKey && { "x-api-key": apiKey }) }
      : apiKey
      ? { Authorization: `Bearer ${apiKey}` }
      : {};
  return { "Content-Type": "application/json", Accept: "*/*", ...auth };
};

export const getModels = async (url, apiKey, type) => {
  const response = await fetch(`${trimSlashes(url)}/models`, { method: "GET", headers: getHeaders(apiKey, type) });
  if (!response.ok) throw await httpError(response);

  const { data } = await response.json();
  if (!Array.isArray(data)) throw new Error("The API did not return a list of models");
  return data.map((x) => x.id || x.modelId).filter(Boolean);
};

export const getChatCompletionsURL = (url, type) => {
  const suffix = type === "Anthropic" ? "/messages" : "/chat/completions";
  const base = trimSlashes(url);
  return base.endsWith(suffix) ? base : base + suffix;
};

async function* openAIChunks(events) {
  for await (const json of events) {
    const chunk = openAIChunk(json);
    if (chunk) yield chunk;
  }
}

export const CustomOpenAIProvider = {
  name: "CustomOpenAI",
  isCustom: true,
  generate: async function* (chat, options, { signal } = {}) {
    const { url, model, temperature } = options;
    // Imported lazily: providers_custom imports this module.
    const { getCustomAPIInfo } = await import("#root/src/api/providers_custom.js");
    const apiData = (await getCustomAPIInfo(url)) || {};

    // Later entries win: API-wide config, then model-specific config.
    const { HEADERS, ...config } = { ...apiData.config, ...apiData.models_config?.[model] };
    const isAnthropic = apiData.type === "Anthropic";
    const messages = await messages_to_json(chat, { imageFormat: isAnthropic ? "anthropic" : "openai" });

    const body = {
      model,
      stream: true,
      ...(temperature !== undefined && { temperature }),
      ...(isAnthropic ? anthropicBody(messages) : { messages }),
      ...config,
    };
    const headers = { ...getHeaders(options.apiKey || apiData.apiKey, apiData.type), ...HEADERS };

    // No time limit: local and non-streaming models can be very slow. Stop still cancels.
    const completionsURL = getChatCompletionsURL(url, apiData.type);
    const response = await postCompletion(completionsURL, { headers, body, signal, timeout: 0 });
    const events = readSSE(response.body);
    yield* isAnthropic ? anthropicChunks(events) : openAIChunks(events);
  },
};
