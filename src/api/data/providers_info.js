/// This module contains all the information (i.e. constants) about the built-in providers.

import { PollinationsProvider } from "../Providers/pollinations.js";
import { GeminiProvider } from "../Providers/google_gemini.js";

export const providers = [PollinationsProvider, GeminiProvider];

export const DEFAULT_PROVIDER = "Pollinations_openai-fast";

// { provider string: {provider object, model, extra options} }
// to be initialised in init.js
export const providers_info = {};

/// Providers that search the web themselves, so the extension doesn't have to.
export const native_search_providers = [GeminiProvider];
