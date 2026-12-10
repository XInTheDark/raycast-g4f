/// Runs shell commands written by the user in custom commands.
/// Never pass it text from anywhere else without the user confirming the resulting command.

import { exec } from "node:child_process";
import { promisify } from "node:util";

import { DEFAULT_ENV } from "#root/src/helpers/env.js";

export async function execShellNoStream(command) {
  const options = { env: DEFAULT_ENV, timeout: 60 * 1000, maxBuffer: 10 * 1024 * 1024 };
  const { stdout } = await promisify(exec)(command, options);
  return stdout.replace(/\r/g, "\n").trim();
}
