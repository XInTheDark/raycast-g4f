/// Dynamic placeholders of custom commands, such as {input} or {clipboard|uppercase}.

import { Clipboard, confirmAlert, showToast, Toast } from "@raycast/api";
import escapeString from "js-string-escape";

import { execShellNoStream } from "#root/src/api/shell.js";
import { getBrowserTab } from "./browser.jsx";

const MODIFIERS = {
  uppercase: (text) => text.toUpperCase(),
  lowercase: (text) => text.toLowerCase(),
  trim: (text) => text.trim(),
  "percent-encode": (text) => encodeURIComponent(text),
  "json-stringify": (text) => JSON.stringify(text),
  escape: (text) => escapeString(text),
};

// Placeholders whose value is not written by the author of the command.
const EXTERNAL = ["input", "selection", "clipboard", "browser-tab"];

const formatDate = () => new Date().toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" });
const formatTime = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "numeric" });

const VALUES = {
  input: (input) => input,
  selection: (input) => input,
  clipboard: async () => (await Clipboard.read()).text ?? "",
  date: formatDate,
  time: formatTime,
  datetime: () => `${formatDate()} at ${formatTime()}`,
  day: () => new Date().toLocaleDateString([], { weekday: "long" }),
  "browser-tab": getBrowserTab,
};

// Split a prompt into text and (nested) placeholders.
export const parsePlaceholders = (text) => {
  const root = [];
  const open = []; // placeholders not yet closed
  let current = "";
  const target = () => (open.length > 0 ? open[open.length - 1] : root);
  const flush = () => {
    if (current) target().push(current);
    current = "";
  };

  for (const char of text) {
    if (char === "{") {
      flush();
      open.push([]);
    } else if (char === "}" && open.length > 0) {
      flush();
      const children = open.pop();
      target().push({ children });
    } else current += char;
  }
  flush();

  // Unclosed braces are ordinary text.
  while (open.length > 0) {
    const children = open.pop();
    target().push("{", ...children);
  }
  return root;
};

// The name written in the template itself. Substituted text must never decide what runs.
const literalName = ({ children }) => (typeof children[0] === "string" ? children[0].split("|")[0].trim() : "");

const usesExternalText = (nodes) =>
  nodes.some(
    (node) => typeof node !== "string" && (EXTERNAL.includes(literalName(node)) || usesExternalText(node.children))
  );

// The longest command that can be reviewed in full. Nothing may be hidden from the person approving it.
const MAX_REVIEWABLE = 1000;

const runShell = async (command, needsConfirmation) => {
  if (needsConfirmation) {
    if (command.length > MAX_REVIEWABLE) {
      throw new Error(`The shell command is too long to review (${command.length} characters). Use less text.`);
    }
    const confirmed = await confirmAlert({
      title: "Run this shell command?",
      message: command,
      primaryAction: { title: "Run" },
    });
    if (!confirmed) throw new Error("The shell command was not run");
  }
  const toast = await showToast(Toast.Style.Animated, "Running shell command");
  try {
    return await execShellNoStream(command);
  } finally {
    await toast.hide();
  }
};

const isModifier = (name) => Object.hasOwn(MODIFIERS, name);
const applyModifiers = (value, modifiers) =>
  modifiers.filter(isModifier).reduce((text, name) => MODIFIERS[name](text), value);

const evaluate = async (node, input) => {
  const content = await resolve(node.children, input);
  const [name, ...rest] = content.split("|");
  const modifiers = rest.map((x) => x.trim());

  switch (literalName(node)) {
    case "shell":
      return await runShell(rest.join("|").trim(), usesExternalText(node.children));
    // Returns its argument as is. It does not go through a shell.
    case "echo": {
      const text = rest.filter((x) => !isModifier(x.trim())).join("|");
      return applyModifiers(text.trim(), modifiers);
    }
    default: {
      // Anything unknown is left as written, so prompts can contain code and JSON.
      if (!Object.hasOwn(VALUES, name.trim())) return `{${content}}`;
      return applyModifiers(await VALUES[name.trim()](input), modifiers);
    }
  }
};

const resolve = async (nodes, input) => {
  let result = "";
  for (const node of nodes) result += typeof node === "string" ? node : await evaluate(node, input);
  return result;
};

export const expandPlaceholders = async (prompt, input) => await resolve(parsePlaceholders(prompt), input);
