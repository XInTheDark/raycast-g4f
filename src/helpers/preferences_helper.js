// Preferences helpers to initialise and update preferences.

import { Preferences } from "#root/src/api/preferences.js";
import { Storage } from "#root/src/api/storage.js";
import { DEFAULT_PROVIDER } from "#root/src/api/data/providers_info.js";
import { isRetiredProvider, renameProvider } from "#root/src/api/data/retired_providers.js";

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

// Update saved model choices that name a removed or renamed model. Safe to run repeatedly.
export const migrateRetiredProviders = async () => {
  let changed = false;
  const migrate = (holder, key, replacement) => {
    let value = renameProvider(holder?.[key]);
    // Without default providers there is nothing safe to switch to; the user has to pick.
    if (isRetiredProvider(value) && !Preferences["hideDefaultProviders"]) value = replacement;
    if (value === holder?.[key]) return;
    holder[key] = value;
    changed = true;
  };

  migrate(Preferences, "defaultProvider", DEFAULT_PROVIDER);
  for (const options of Object.values(Preferences["commandOptions"] ?? {})) migrate(options, "commandProvider", "");

  if (changed) await savePreferencesToStorage(Preferences);
};
