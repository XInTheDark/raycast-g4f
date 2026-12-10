/// Reads attached files and extracts their text.
/// An attachment is a file path, or a `{path, content, mtime}` object with its text cached.

import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { Preferences } from "../api/preferences.js";
import { DEFAULT_ENV } from "./env.js";

const run = promisify(execFile);

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_CHARS = 1_000_000;

const IMAGE_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".heic": "image/heic",
  ".heif": "image/heif",
};

const OFFICE_TYPES = [".docx", ".pptx", ".xlsx", ".doc", ".ppt", ".xls"];
const MARKITDOWN_TYPES = [".pdf", ...OFFICE_TYPES, ".odt", ".odp", ".ods", ".rtf", ".epub", ".mobi"];
const DOCLING_TYPES = [".pdf", ...OFFICE_TYPES, ".html", ".md", ".txt"];

export const getFilePath = (file) => (typeof file === "string" ? file : file.path);
export const imageMimeType = (filePath) => IMAGE_TYPES[path.extname(filePath).toLowerCase()];

export const getBackendForFile = (filePath) => {
  const extension = path.extname(filePath).toLowerCase();
  const preferred = Preferences["fileProcessingBackend"];
  if (preferred === "docling" && DOCLING_TYPES.includes(extension)) return "docling";
  return MARKITDOWN_TYPES.includes(extension) ? "markitdown" : "simple";
};

// Arguments are passed as an array, never through a shell: file names can contain anything.
const runConverter = async (command, args, timeout) => {
  try {
    return await run(command, args, { env: DEFAULT_ENV, timeout, maxBuffer: 32 * 1024 * 1024 });
  } catch (error) {
    if (error.code === "ENOENT") throw new Error(`Reading this file needs ${command}: run \`pipx install ${command}\``);
    throw new Error(`${command} could not read the file: ${error.stderr?.trim().split("\n").pop() || error.message}`);
  }
};

const readWithDocling = async (filePath) => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "docling-"));
  try {
    const args = [filePath, "--to", "md", "--output", folder];
    args.push("--pdf-backend", "dlparse_v4", "--ocr-engine", "ocrmac", "--image-export-mode", "placeholder");
    await runConverter("docling", args, 120 * 1000);

    const output = (await fs.readdir(folder)).find((name) => name.endsWith(".md"));
    if (!output) throw new Error("docling produced no output");
    return await fs.readFile(path.join(folder, output), "utf8");
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
};

const readPlainText = async (filePath) => {
  const buffer = await fs.readFile(filePath);
  if (buffer.includes(0)) throw new Error(`Unsupported file type: ${path.basename(filePath)} is not a text file`);
  return buffer.toString("utf8");
};

const extractText = async (filePath) => {
  switch (getBackendForFile(filePath)) {
    case "docling":
      return await readWithDocling(filePath);
    case "markitdown":
      return (await runConverter("markitdown", [filePath], 60 * 1000)).stdout.trim();
    default:
      return await readPlainText(filePath);
  }
};

// Returns the attachment with up-to-date text. Cached text is reused while the file is unchanged,
// and kept if the file has since been deleted.
export const readAttachment = async (file) => {
  const filePath = getFilePath(file);
  const cached = typeof file?.content === "string" ? file : null;

  const stats = await fs.stat(filePath).catch(() => null);
  if (!stats) {
    if (cached) return cached;
    throw new Error(`File not found: ${path.basename(filePath)}`);
  }
  if (cached && cached.mtime === stats.mtime.getTime()) return cached;
  if (stats.size > MAX_FILE_BYTES) throw new Error(`${path.basename(filePath)} is larger than 20 MB`);

  const text = await extractText(filePath);
  if (text.length > MAX_TEXT_CHARS) throw new Error(`${path.basename(filePath)} has too much text to send`);
  return { path: filePath, content: `---\nFile: ${filePath}\n\n${text}`, mtime: stats.mtime.getTime() };
};

// Cache text with a message, so that it stays available if the file changes or disappears.
// Files without extractable text are left as paths; providers handle or reject them later.
export const cacheAttachments = async (files = []) =>
  await Promise.all(
    files.map(async (file) => {
      if (imageMimeType(getFilePath(file))) return file;
      return await readAttachment(file).catch(() => file);
    })
  );

export const unavailableNote = (file, reason) =>
  `[Attached file ${path.basename(getFilePath(file))} is not included: ${reason}]`;

// Split attachments into text blocks and base64 images. A problem with a `required` file is an
// error; otherwise (a file further back in a chat) it becomes a note, so the chat can continue.
export const renderAttachments = async (files, { required = true, acceptsImages = true } = {}) => {
  const texts = [];
  const images = [];

  for (const file of files) {
    const filePath = getFilePath(file);
    const mimeType = imageMimeType(filePath);
    try {
      if (!mimeType) texts.push((await readAttachment(file)).content);
      else if (!acceptsImages) {
        throw new Error("This model can't read images. Use Google Gemini or a custom API with a vision model.");
      } else images.push({ mimeType, data: (await fs.readFile(filePath)).toString("base64") });
    } catch (error) {
      if (required) throw error;
      texts.push(unavailableNote(file, error.message));
    }
  }

  return { texts, images };
};
