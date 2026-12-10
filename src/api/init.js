/// This module initialises everything that is needed for the extension to work.
/// All modules should be calling this function.

import { initPreferences, migrateRetiredProviders } from "#root/src/helpers/preferences_helper.js";
import { initProviders } from "#root/src/api/providers.js";
import { initCustomAPIs } from "#root/src/api/providers_custom.js";
import { initProvidersReact } from "#root/src/api/data/providers_react.jsx";

import { Preferences } from "#root/src/api/preferences.js";

let initialising = null;

const runInit = async () => {
  const start = Date.now();

  // Order matters here, as some modules depend on others.
  await initPreferences();
  initProviders();
  await migrateRetiredProviders();
  await initCustomAPIs();
  await initProvidersReact();

  console.log(`Extension initialised in ${Date.now() - start}ms`);

  // Debug
  if (Preferences.devMode) {
    const { debugInit } = await import("#root/src/debug/debug_init.js");
    await debugInit();
  }
};

// Note: Everything in this extension, which relies on anything from the modules above,
// must call init() at least once before using any of the modules. Otherwise, it's undefined behaviour.
// Concurrent callers share one initialisation, and a failed one can be retried.
export function init() {
  initialising ??= runInit().catch((error) => {
    initialising = null;
    throw error;
  });
  return initialising;
}
