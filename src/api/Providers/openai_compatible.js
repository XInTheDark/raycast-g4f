/// Shared client for APIs that speak the OpenAI chat completions protocol.

import fetch from "#root/src/api/fetch.js";
import { httpError } from "#root/src/api/http_error.js";
import { readSSE } from "#root/src/api/streams.js";
import { messages_to_json } from "#root/src/classes/message.js";

// Time allowed for a model to start responding. Reasoning models can be slow to send headers.
export const COMPLETION_TIMEOUT = 120 * 1000;

// POST a completion request, returning the response only if it succeeded.
export const postCompletion = async (url, { headers, body, signal, timeout = COMPLETION_TIMEOUT }) => {
  const send = (payload) => fetch(url, { method: "POST", headers, body: JSON.stringify(payload), signal }, { timeout });

  let response = await send(body);
  if (response.ok) return response;
  const error = await httpError(response);

  // Some reasoning models only accept the default temperature.
  if (response.status === 400 && body.temperature !== undefined && /temperature/i.test(error.message)) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { temperature, ...rest } = body;
    response = await send(rest);
    if (response.ok) return response;
    throw await httpError(response);
  }

  throw error;
};

export const openAIChunk = (json) => {
  if (json.error) throw new Error(json.error.message || JSON.stringify(json.error));
  const choice = json.choices?.[0];
  return choice?.delta?.content ?? choice?.message?.content ?? "";
};

// A provider backed by a single public OpenAI-compatible endpoint that needs no key.
export const openAICompatibleProvider = ({ name, url, models }) => ({
  name,
  models,
  generate: async function* (chat, options, { signal } = {}) {
    const body = {
      model: options.model,
      messages: await messages_to_json(chat),
      stream: true,
      ...(options.temperature !== undefined && { temperature: options.temperature }),
    };
    const headers = { "Content-Type": "application/json", Accept: "text/event-stream" };
    const response = await postCompletion(url, { headers, body, signal });

    for await (const json of readSSE(response.body)) {
      const chunk = openAIChunk(json);
      if (chunk) yield chunk;
    }
  },
});
