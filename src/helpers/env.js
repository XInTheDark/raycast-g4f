import os from "node:os";

// Raycast starts with a minimal PATH, so common tool locations are added to it.
export const DEFAULT_PATH = [
  "/opt/homebrew/bin",
  "/opt/homebrew/sbin",
  "/usr/local/bin",
  `${os.homedir()}/.local/bin`,
  process.env.PATH,
  "/usr/bin:/bin:/usr/sbin:/sbin",
]
  .filter(Boolean)
  .join(":");

export const DEFAULT_ENV = {
  ...process.env,
  PATH: DEFAULT_PATH,
};
