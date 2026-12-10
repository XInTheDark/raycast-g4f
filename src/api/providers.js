/// This module unifies all available providers.
/// It exports functions to communicate directly with each provider, as well as predefined info for each provider.
/// (Note: the actual constants are in providers_info.js)
/// Any function that needs to interact with a provider must import this module, directly or indirectly.

import { Preferences } from "./preferences.js";
import { providers, providers_info, native_search_providers, DEFAULT_PROVIDER } from "./data/providers_info.js";
import { isRetiredProvider, RENAMED_PROVIDERS } from "./data/retired_providers.js";
export * from "./data/providers_info.js";

// Initialise providers function
export function initProviders() {
  for (const provider of providers) {
    for (const model of provider.models) {
      providers_info[`${provider.name}_${model.alias || model.model}`] = { provider, ...model };
    }
  }
}

export const has_native_web_search = (provider) => native_search_providers.includes(provider);

// Additional options derived from the settings of a chat or preset
export const additional_provider_options = (chatOptions) => {
  const options = {};
  if (chatOptions?.creativity) options.temperature = Math.max(0.0, Number(chatOptions.creativity));
  if (chatOptions?.webSearch) options.webSearch = chatOptions.webSearch;
  return options;
};

// Resolves a provider string to one that exists, falling back to the preference when it is empty.
// A removed built-in provider is replaced by another built-in one. Anything else that is missing
// (e.g. a deleted custom API) is an error: silently sending a private chat elsewhere would be wrong.
export const get_provider_string = (providerString) => {
  const stored = providerString || Preferences["defaultProvider"];
  const requested = RENAMED_PROVIDERS[stored] ?? stored;
  if (providers_info[requested]) return requested;

  if (isRetiredProvider(requested) && !Preferences["hideDefaultProviders"]) {
    const preferred = Preferences["defaultProvider"];
    const fallback = providers_info[preferred] ? preferred : DEFAULT_PROVIDER;
    if (providers_info[fallback]) return fallback;
  }

  throw new Error("The selected model is no longer available. Choose another one in the settings.");
};

// Get the default provider string. If the commandId is provided, it will be used to get the default provider for that command.
export const default_provider_string = (commandId) => {
  const commandProvider = Preferences["commandOptions"]?.[commandId]?.commandProvider;
  return get_provider_string(commandProvider || Preferences["defaultProvider"]);
};

// Get provider info based on a provider STRING (i.e. the key in providers_info)
export const get_provider_info = (providerString) => {
  return providers_info[get_provider_string(providerString)];
};

// Get options from info
export const get_options_from_info = (info, chatOptions = {}) => {
  const options = { ...info, ...additional_provider_options(chatOptions) };
  // we delete the provider key since it's not an option
  delete options.provider;
  return options;
};
