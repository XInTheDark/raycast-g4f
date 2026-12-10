// Preferences helpers to initialise and update preferences.

import { Preferences } from "#root/src/api/preferences.js";
import { Storage } from "#root/src/api/storage.js";
import { DEFAULT_PROVIDER } from "#root/src/api/data/providers_info.js";
import { isRetiredProvider } from "#root/src/api/data/retired_providers.js";

export const PreferencesStorageKey = "Preferences";

export const loadPreferencesFromStorage = async () => {
  try {
    const data = await Storage.read(PreferencesStorageKey);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error("Error loading preferences:", error);
    return {};
  }
};

export const savePreferencesToStorage = async (preferences) => {
  try {
    await Storage.write(PreferencesStorageKey, JSON.stringify(preferences));
  } catch (error) {
    console.error("Error saving preferences:", error);
    throw error;
  }
};

export const updatePreferences = async (key, value) => {
  Preferences[key] = value;
  await savePreferencesToStorage(Preferences);
};

// Load preferences from storage and config
export const initPreferences = async () => {
  const prefs = await loadPreferencesFromStorage();
  Object.assign(Preferences, prefs);
};

// Replace saved model choices that name a removed built-in provider. Safe to run repeatedly.
export const migrateRetiredProviders = async () => {
  // Without default providers there is nothing safe to switch to; the user has to pick.
  if (Preferences["hideDefaultProviders"]) return;
  let changed = false;

  if (isRetiredProvider(Preferences["defaultProvider"])) {
    Preferences["defaultProvider"] = DEFAULT_PROVIDER;
    changed = true;
  }
  for (const options of Object.values(Preferences["commandOptions"] ?? {})) {
    if (isRetiredProvider(options?.commandProvider)) {
      options.commandProvider = "";
      changed = true;
    }
  }

  if (changed) await savePreferencesToStorage(Preferences);
};
