/// Web search through the `ddgs` command line tool (`pipx install ddgs`).

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import { promisify } from "node:util";

import { DEFAULT_ENV } from "#root/src/helpers/env.js";
import { getSupportPath } from "#root/src/helpers/extension_helper.js";

const execFileAsync = promisify(execFile);

// Arguments are passed as an array, never through a shell: the query may come from a model.
// ddgs 9 takes the query as `-q`; its predecessor `duckduckgo-search` used `-k`.
const runSearch = async (queryFlag, query, maxResults, file) => {
  const args = ["text", queryFlag, query, "-s", "off", "-m", String(maxResults), "-o", file];
  return await execFileAsync("ddgs", args, { cwd: getSupportPath(), env: DEFAULT_ENV, timeout: 20 * 1000 });
};

const search = async (query, maxResults, file) => {
  try {
    return await runSearch("-q", query, maxResults, file);
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Web search needs the ddgs tool: run `pipx install ddgs`");
    if (!/No such option/i.test(error.stderr)) throw error;
    return await runSearch("-k", query, maxResults, file);
  }
};

const formatResults = (results) =>
  results.map((x, i) => `${i + 1}.\nURL: ${x.href}\nTitle: ${x.title}\nContent: ${x.body}`).join("\n\n");

export async function ddgsRequest(query, { maxResults = 10 } = {}) {
  const file = `ddgs_${randomUUID()}.json`;
  const path = `${getSupportPath()}/${file}`;

  try {
    const { stdout, stderr } = await search(query, maxResults, file);
    // ddgs can exit successfully without writing results, e.g. when rate limited.
    const results = await fs.readFile(path, "utf8").then(JSON.parse, () => []);
    if (results.length === 0) {
      const reason = `${stdout}${stderr}`.trim().split("\n").pop()?.slice(0, 200);
      throw new Error(`The search returned no results${reason ? ` (${reason})` : ""}`);
    }
    return formatResults(results);
  } finally {
    await fs.rm(path, { force: true });
  }
}
