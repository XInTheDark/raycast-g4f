// Mounts a command with React and interacts with the elements it renders.

import React, { act } from "react";
import { create } from "react-test-renderer";

import { load } from "./load.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// react-test-renderer prints a deprecation notice on every render.
const reportError = console.error;
console.error = (...args) => {
  if (!String(args[0]).includes("react-test-renderer is deprecated")) reportError(...args);
};

export const loadViews = async (source, stubs = {}) =>
  await load(source, { "@raycast/api": "raycast-ui.js", ...stubs });

export const until = async (condition, timeout = 3000) => {
  const end = Date.now() + timeout;
  while (!condition()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for: ${condition}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  }
};

export const render = async (type, props = {}) => {
  let renderer;
  await act(async () => {
    renderer = create(React.createElement(type, props));
  });

  const all = (name, match = {}) =>
    renderer.root.findAll(
      (node) => node.type === name && Object.entries(match).every(([key, value]) => node.props[key] === value)
    );
  const one = (name, match) => {
    const [first] = all(name, match);
    if (!first) throw new Error(`No ${name} ${JSON.stringify(match ?? {})}`);
    return first;
  };

  return {
    all,
    one,
    // Call a handler of an element, e.g. run("onAction", "Action", { title: "Copy" })
    run: async (handler, name, match, ...args) => {
      await act(async () => {
        await one(name, match).props[handler](...args);
      });
    },
    // The view a "Action.Push" would open.
    open: async (title) => {
      const { target } = one("Action.Push", { title }).props;
      return await render(target.type, target.props);
    },
    unmount: async () => await act(async () => renderer.unmount()),
  };
};
