// Message models and conversions.
// - Message: one turn, as sent to providers.
// - MessagePair: a user message and its answer, as stored by AI Chat.

import { renderAttachments } from "../helpers/fileProcessor.js";

export class Message {
  // `files` are attachments: paths, or objects with cached text. They are read when the message is sent.
  constructor({ role = "", content = "", files = [] } = {}) {
    this.role = role;
    this.content = content;
    if (files && files.length > 0) this.files = files;
  }
}

export class MessagePair {
  // The class is completely JSON-compatible: chats are stored and loaded as plain objects,
  // which are used as MessagePairs without conversion.
  //
  // When initialising, we can pass in either prompt and answer, or first and second.
  // When accessing, always strictly use the first and second properties.
  constructor({
    prompt = "",
    answer = "",
    first = { role: "user", content: "" },
    second = { role: "assistant", content: "" },
    creationDate = new Date(),
    id = new Date().getTime(),
    finished = false,
    visible = true,
    files = [],
  } = {}) {
    this.first = { role: "user", content: prompt };
    this.second = { role: "assistant", content: answer };
    if (first.content) this.first = first;
    if (second.content) this.second = second;

    this.creationDate = creationDate;
    this.id = id;
    this.finished = finished;
    this.visible = visible;
    if (files && files.length > 0) this.files = files;
  }
}

// Utilities

// Format an array of MessagePairs into an array of Messages. Pairs are stored newest first.
export const pairs_to_messages = (pairs, query = null) => {
  const chat = [];

  for (let i = pairs.length - 1; i >= 0; i--) {
    const { first, second, files, webContext = "" } = pairs[i];
    if (!first.content && !files?.length) continue;

    chat.push(new Message({ role: first.role, content: first.content + webContext, files }));
    if (second.content) chat.push(new Message({ role: second.role, content: second.content }));
  }
  if (query) chat.push(new Message({ role: "user", content: query }));
  return chat;
};

// Format an array of Messages into a single string
// assistant: Whether to include the additional "Assistant:" prompt
export const format_chat_to_prompt = (chat, { assistant = true } = {}) => {
  let prompt = "";
  for (const { role, content } of chat) prompt += `${capitalize(role)}: ${content}\n`;
  if (assistant) prompt += "Assistant:";
  return prompt;
};

const imageParts = {
  openai: ({ mimeType, data }) => ({ type: "image_url", image_url: { url: `data:${mimeType};base64,${data}` } }),
  anthropic: ({ mimeType, data }) => ({ type: "image", source: { type: "base64", media_type: mimeType, data } }),
};

const toWireMessage = async ({ role, content, files }, imageFormat) => {
  if (!files?.length) return { role, content };

  const { texts, images } = await renderAttachments(files);
  const text = [...texts, content].filter(Boolean).join("\n\n");
  if (images.length === 0) return { role, content: text };

  if (!imageFormat) {
    throw new Error("This model can't read images. Use Google Gemini or a custom API with a vision model.");
  }
  const textPart = text ? [{ type: "text", text }] : [];
  return { role, content: [...images.map(imageParts[imageFormat]), ...textPart] };
};

// Format an array of Messages (NOT pairs) into the JSON used by chat APIs, with the contents of
// attached files included. `imageFormat` is "openai" or "anthropic" for APIs that accept images.
export const messages_to_json = async (chat, { imageFormat = null } = {}) => {
  return await Promise.all(chat.map((message) => toWireMessage(message, imageFormat)));
};

export const capitalize = (str) => {
  return str.charAt(0).toUpperCase() + str.slice(1);
};
