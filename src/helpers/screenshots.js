/// Screenshots taken by "Ask About Screen Content". Each gets its own file, because chats keep
/// referring to them; only the newest ones are kept.

import fs from "node:fs/promises";
import path from "node:path";

import { getSupportPath } from "./extension_helper.js";

const KEEP = 20;

// Deletes old screenshots and returns the path for a new one.
export const newScreenshotPath = async () => {
  const folder = path.join(getSupportPath(), "screenshots");
  await fs.mkdir(folder, { recursive: true });

  const names = (await fs.readdir(folder)).filter((name) => name.startsWith("screenshot-")).sort();
  for (const name of names.slice(0, Math.max(0, names.length - KEEP + 1))) {
    await fs.rm(path.join(folder, name), { force: true });
  }
  return path.join(folder, `screenshot-${Date.now()}.png`);
};
