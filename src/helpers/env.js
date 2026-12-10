import os from "node:os";

// Raycast starts with a minimal PATH, so common tool locations are added to it.
export const DEFAULT_PATH = [
  // pipx installs here; it comes first so that a newer version wins over an old system-wide one.
  `${os.homedir()}/.local/bin`,
  "/opt/homebrew/bin",
  "/opt/homebrew/sbin",
  "/usr/local/bin",
  process.env.PATH,
  "/usr/bin:/bin:/usr/sbin:/sbin",
]
  .filter(Boolean)
  .join(":");

export const DEFAULT_ENV = {
  ...process.env,
  PATH: DEFAULT_PATH,
};
