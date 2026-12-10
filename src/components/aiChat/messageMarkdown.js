import { Preferences } from "../../api/preferences.js";

// How a response is displayed: with a cursor while it loads, and any error below it.
export const messageMarkdown = (message, format = (text) => text) => {
  const loading = !message.finished && Preferences["useCursorIcon"];
  const content = `${message.second.content}${loading ? " ●" : ""}`;
  const error = message.error ? `\n\n> **Error:** ${message.error.replace(/\n/g, " ")}` : "";
  return `${format(content)}${error}`;
};
