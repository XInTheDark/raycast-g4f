/// Built-in providers that no longer exist. Stored chats, presets and preferences may still name them.

const RETIRED_PROVIDERS = [
  "Nexra",
  "DeepInfra",
  "Blackbox",
  "DuckDuckGo",
  "BestIM",
  "Ai4Chat",
  "DarkAI",
  "Mhystical",
  "PizzaGPT",
  "MetaAI",
  "Replicate",
  "Phind",
];

export const isRetiredProvider = (key) =>
  typeof key === "string" && RETIRED_PROVIDERS.some((name) => key.startsWith(`${name}_`));

// Entries whose underlying model was replaced by a newer one of the same family.
export const RENAMED_PROVIDERS = {
  "Google Gemini_gemini-3-pro": "Google Gemini_gemini-3.1-pro",
};

export const renameProvider = (key) => RENAMED_PROVIDERS[key] ?? key;
