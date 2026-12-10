/// Google Gemini, using the user's own API key(s).

import fs from "node:fs/promises";
import path from "node:path";

import fetch from "#root/src/api/fetch.js";
import { httpError } from "#root/src/api/http_error.js";
import { readSSE } from "#root/src/api/streams.js";
import { Preferences } from "../preferences.js";
import { getFilePath, readAttachment, unavailableNote } from "#root/src/helpers/fileProcessor.js";
import { COMPLETION_TIMEOUT } from "./openai_compatible.js";

const API_URL = "https://generativelanguage.googleapis.com/v1beta/models";

// Gemini rejects larger requests; files this big would need the separate upload API.
const MAX_INLINE_BYTES = 20 * 1024 * 1024;

const SAFETY_SETTINGS = ["HATE_SPEECH", "SEXUALLY_EXPLICIT", "DANGEROUS_CONTENT", "HARASSMENT"].map((category) => ({
  category: `HARM_CATEGORY_${category}`,
  threshold: "BLOCK_NONE",
}));

const MIME_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".pdf": "application/pdf",
  ".wav": "audio/wav",
  ".mp3": "audio/mp3",
  ".aiff": "audio/aiff",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".mp4": "video/mp4",
  ".mpeg": "video/mpeg",
  ".mov": "video/mov",
  ".avi": "video/avi",
  ".webm": "video/webm",
  ".wmv": "video/wmv",
  ".3gp": "video/3gpp",
};

// Media that Gemini understands is sent as is; anything else is sent as extracted text.
const fileToPart = async (file) => {
  const filePath = getFilePath(file);
  const mimeType = MIME_TYPES[path.extname(filePath).toLowerCase()];
  if (!mimeType) return { text: (await readAttachment(file)).content };
  return { inlineData: { mimeType, data: (await fs.readFile(filePath)).toString("base64") } };
};

// Like fileToPart, but a file further back in the chat that can't be sent becomes a note.
const attachmentPart = async (file, { required, budget }) => {
  try {
    const part = await fileToPart(file);
    const bytes = (part.inlineData?.data.length ?? 0) * 0.75;
    if (bytes > budget.bytes) throw new Error("attached files are too large for Gemini (20 MB maximum)");
    budget.bytes -= bytes;
    return part;
  } catch (error) {
    if (required) throw error;
    return { text: unavailableNote(file, error.message) };
  }
};

export const toGeminiContents = async (chat) => {
  const contents = [];
  const budget = { bytes: MAX_INLINE_BYTES };

  // Newest first, so that the size budget goes to the most recent files.
  for (let i = chat.length - 1; i >= 0; i--) {
    const message = chat[i];
    const parts = [];
    for (const file of message.files ?? []) {
      parts.push(await attachmentPart(file, { required: i === chat.length - 1, budget }));
    }
    if (message.content) parts.push({ text: message.content });
    if (parts.length > 0) contents.unshift({ role: message.role === "user" ? "user" : "model", parts });
  }
  return contents;
};

const partToText = (part) => {
  if (part.thought) return "";
  if (part.executableCode) return `\n\`\`\`python\n${part.executableCode.code}\n\`\`\`\n`;
  if (part.codeExecutionResult) return `\n\`\`\`\n${part.codeExecutionResult.output ?? ""}\n\`\`\`\n`;
  return part.text ?? "";
};

const geminiChunk = (json) => {
  if (json.error) throw new Error(json.error.message);
  const blocked = json.promptFeedback?.blockReason;
  if (blocked) throw new Error(`Gemini blocked this prompt: ${blocked}`);
  return (json.candidates?.[0]?.content?.parts ?? []).map(partToText).join("");
};

async function* requestGemini({ model, apiKey, body, signal }) {
  const response = await fetch(
    `${API_URL}/${model}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal,
    },
    { timeout: COMPLETION_TIMEOUT }
  );
  if (!response.ok) throw await httpError(response);

  for await (const json of readSSE(response.body)) {
    const chunk = geminiChunk(json);
    if (chunk) yield chunk;
  }
}

// Thinking is left at each model's default: the way to configure it differs between model generations.
const buildBody = (contents, options, tools) => ({
  contents,
  safetySettings: SAFETY_SETTINGS,
  generationConfig: {
    maxOutputTokens: 64000,
    // Gemini's temperature ranges over [0, 2].
    ...(options.temperature !== undefined && { temperature: Math.min(2, options.temperature * 1.5) }),
  },
  ...(tools.length > 0 && { tools }),
});

// Tool sets to try, most capable first: some models reject the search tools.
const toolSets = (options) => {
  const search = ["auto", "balanced", "always"].includes(options.webSearch);
  const base = Preferences["codeInterpreter"] ? [{ codeExecution: {} }] : [];
  return search ? [[{ googleSearch: {} }, { urlContext: {} }, ...base], base] : [base];
};

export const GeminiProvider = {
  name: "Google Gemini",
  isCustom: true,
  models: [
    { model: "default" },
    { model: "flash" },
    { model: "pro" },
    { model: "gemini-3.8-flash" },
    { model: "gemini-3.5-flash-lite" },
    { model: "gemini-3-flash-preview", alias: "gemini-3-flash" },
    { model: "gemini-3.1-pro-preview", alias: "gemini-3.1-pro" },
    { model: "experimental" },
  ],
  // Entries that stand for a list of models; the first one that works is used.
  model_aliases: {
    default: ["gemini-flash-latest", "gemini-3.8-flash"],
    flash: ["gemini-3.8-flash", "gemini-flash-latest"],
    pro: ["gemini-pro-latest", "gemini-3.1-pro-preview"],
    experimental: ["gemini-4-hydrogen", "gemini-flash-latest"],
  },
  generate: async function* (chat, options, { signal } = {}) {
    const apiKeys = (Preferences["GeminiAPIKeys"] || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (apiKeys.length === 0) throw new Error("Add a Google Gemini API key in Preferences > Google Gemini");

    const models = this.model_aliases[options.model] ?? [options.model];
    const contents = await toGeminiContents(chat);
    const attempts = toolSets(options).flatMap((tools) =>
      models.flatMap((model) => apiKeys.map((apiKey) => ({ model, apiKey, tools })))
    );

    let lastError;
    for (const { model, apiKey, tools } of attempts) {
      let started = false;
      try {
        const body = buildBody(contents, options, tools);
        for await (const chunk of requestGemini({ model, apiKey, body, signal })) {
          started = true;
          yield chunk;
        }
        return;
      } catch (error) {
        // Restarting after partial output would corrupt the response.
        if (started || signal?.aborted) throw error;
        console.log(`Gemini ${model} failed: ${error.message}`);
        lastError = error;
      }
    }
    throw lastError;
  },
};
