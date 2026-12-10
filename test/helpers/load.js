// Bundles source modules with a stubbed Raycast API so they can run under `node --test`.

import { build } from "esbuild";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "node_modules/.cache/test");

/**
 * @param {string} source - module source, e.g. `export * from "#root/src/api/streams.js";`
 * @returns a fresh instance of the bundled module (module state is not shared between calls)
 */
export async function load(source) {
  mkdirSync(outDir, { recursive: true });
  const outfile = path.join(outDir, `${randomUUID()}.mjs`);

  await build({
    stdin: { contents: source, resolveDir: root, loader: "js" },
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    jsx: "automatic",
    alias: { "@raycast/api": path.join(root, "test/stubs/raycast.js") },
    outfile,
    logLevel: "error",
  });

  return await import(pathToFileURL(outfile));
}
