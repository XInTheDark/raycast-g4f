// Minimal in-memory stand-in for @raycast/api. Tests steer it through `globalThis.raycast`.

import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

globalThis.raycast ??= {};
const state = globalThis.raycast;
state.storage ??= new Map();
state.preferences ??= {};
state.toasts ??= [];
state.supportPath ??= mkdtempSync(path.join(os.tmpdir(), "g4f-test-"));

export const LocalStorage = {
  getItem: async (key) => state.storage.get(key),
  setItem: async (key, value) => void state.storage.set(key, value),
  removeItem: async (key) => void state.storage.delete(key),
  allItems: async () => Object.fromEntries(state.storage),
};

export const getPreferenceValues = () => ({ ...state.preferences });
export const environment = {
  get supportPath() {
    return state.supportPath;
  },
  assetsPath: "",
};

export const Toast = { Style: { Animated: "animated", Success: "success", Failure: "failure" } };
export const showToast = async (style, title, message) => {
  const toast = typeof style === "object" ? { ...style } : { style, title, message };
  state.toasts.push(toast);
  return Object.assign(toast, { hide: async () => {} });
};
// Confirms or dismisses according to `globalThis.raycast.confirm`.
export const confirmAlert = async (options) => {
  if (!state.confirm) return false;
  await options?.primaryAction?.onAction?.();
  return true;
};

export const AI = { Model: {}, ask: (...args) => state.ask(...args) };
export const Clipboard = { read: async () => ({ text: state.clipboard ?? "" }), copy: async () => {} };
export const BrowserExtension = { getContent: async () => state.browserTab ?? "" };
export const getSelectedText = async () => state.selectedText ?? "";

export const useNavigation = () => ({ push() {}, pop() {} });
export const Action = {};
export const ActionPanel = {};
export const Detail = {};
export const Form = {};
export const Icon = {};
export const Keyboard = { Shortcut: { Common: {} } };
export const List = {};
export const LaunchType = {};
export const launchCommand = async () => {};
export const popToRoot = async () => {};
export const showInFinder = async () => {};
export const closeMainWindow = async () => {};
