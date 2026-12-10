// Bundles source modules with a stubbed Raycast API so they can run under `node --test`.

import { build } from "esbuild";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "node_modules/.cache/test");

const stubPlugin = (stubs) => ({
  name: "stubs",
  setup(builder) {
    builder.onResolve({ filter: /./ }, (args) => {
      const match = Object.keys(stubs).find((ending) => args.path.endsWith(ending));
      return match ? { path: path.join(root, "test/stubs", stubs[match]) } : undefined;
    });
  },
});

/**
 * @param {string} source - module source, e.g. `export * from "#root/src/api/streams.js";`
 * @param {Object} [stubs] - { import path ending: replacement file in test/stubs }
 * @returns a fresh instance of the bundled module (module state is not shared between calls)
 */
export async function load(source, stubs = {}) {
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
    plugins: [stubPlugin(stubs)],
    outfile,
    logLevel: "error",
  });

  return await import(pathToFileURL(outfile));
}
