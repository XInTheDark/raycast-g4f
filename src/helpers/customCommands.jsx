import { Storage } from "../api/storage.js";
import { renameProvider } from "../api/data/retired_providers.js";
import { expandPlaceholders } from "./placeholders.js";

export class CustomCommand {
  constructor({ name = "", prompt = "", id = Date.now().toString(), options = {}, shortcut = "", model = "" }) {
    this.name = name;
    this.prompt = prompt;
    this.id = id;
    this.options = options;
    this.shortcut = shortcut;
    this.model = model;
  }

  // returns a function that can be passed to the processPrompt parameter of useGPT
  processPromptFunction() {
    // Note that for custom commands, context is always null, and useSelected is always true.
    // Hence, only one of query or selected will be non-null.
    return async ({ query, selected }) => await expandPlaceholders(this.prompt, (query || selected || "").trim());
  }
}

export const getCustomCommands = async () => {
  const retrieved = await Storage.read("customCommands", "[]");
  return JSON.parse(retrieved).map((x) => new CustomCommand({ ...x, model: renameProvider(x.model) }));
};

export const setCustomCommands = async (commands) => {
  if (commands) await Storage.write("customCommands", JSON.stringify(commands));
};
