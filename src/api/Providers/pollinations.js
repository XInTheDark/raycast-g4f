import { openAICompatibleProvider } from "./openai_compatible.js";

// Keyless endpoint of https://pollinations.ai
export const PollinationsProvider = openAICompatibleProvider({
  name: "Pollinations",
  url: "https://text.pollinations.ai/openai",
  models: [{ model: "openai-fast" }],
});
