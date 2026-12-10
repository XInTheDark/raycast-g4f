// @raycast/api for render tests: every UI component renders as a host element named after it,
// so that a test can find it and call its handlers.

import { createElement } from "react";

export * from "./raycast.js";

// Props that hold elements, rendered as children so they are part of the tree.
const component = (name) => {
  const render = ({ actions, detail, searchBarAccessory, metadata, children, ...props }) =>
    createElement(name, props, actions, detail, searchBarAccessory, metadata, children);

  // Capitalised properties are sub-components, e.g. List.Item.Detail.
  return new Proxy(render, {
    get: (target, key) => {
      if (typeof key !== "string" || !/^[A-Z]/.test(key)) return target[key];
      return (target[key] ??= component(`${name}.${key}`));
    },
  });
};

export const Action = component("Action");
export const ActionPanel = component("ActionPanel");
export const Detail = component("Detail");
export const Form = component("Form");
export const List = component("List");

const names = new Proxy({}, { get: (_, key) => key });
export const Icon = names;
export const Color = names;
// Only the shortcuts that exist in the real API.
const SHORTCUTS =
  "Copy CopyDeeplink CopyName CopyPath Save Duplicate Edit MoveDown MoveUp New Open OpenWith Pin Refresh";
export const Keyboard = { Shortcut: { Common: Object.fromEntries(SHORTCUTS.split(" ").map((key) => [key, key])) } };
