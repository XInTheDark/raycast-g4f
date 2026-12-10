/// Deciding what an AI command sends, and when.

import { Preferences } from "../api/preferences.js";
import * as providers from "../api/providers.js";

export const buildPrimaryQuery = ({ context, selected, argQuery }) =>
  [context, selected, argQuery].filter(Boolean).join("\n\n");

// Whether there is enough input to get a response without asking the user first.
export const canRunImmediately = ({ useSelected, selected, requireQuery, argQuery, forceShowForm }) => {
  if (forceShowForm) return false;
  if (useSelected && selected) return !requireQuery || !!argQuery;
  return !!argQuery;
};

export const applyDefaultLanguage = (prompt) => {
  const language = Preferences["defaultLanguage"];
  if (!language || language === "English") return prompt;
  return `The default language is ${language}. Respond in this language.\n\n${prompt}`;
};

// The model of a command: the one it requires, else the one configured for it.
export const resolveProvider = (commandId, allowedProviders) => {
  let key;
  if (allowedProviders?.length > 0) {
    const preferred = Preferences["defaultProvider"];
    key = providers.get_provider_string(allowedProviders.includes(preferred) ? preferred : allowedProviders[0]);
  } else key = providers.default_provider_string(commandId);

  return { key, info: providers.providers_info[key] };
};
