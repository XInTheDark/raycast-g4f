import { spawn } from "node:child_process";
import fs from "node:fs";

import { popToRoot, showToast, Toast, confirmAlert, Icon } from "@raycast/api";

import { version } from "../../package.json";
import fetch from "#root/src/api/fetch.js";
import { httpError } from "#root/src/api/http_error.js";
import { Storage } from "../api/storage.js";
import { Preferences } from "../api/preferences.js";
import { DEFAULT_ENV } from "./env.js";
import { getAssetsPath, getSupportPath } from "./extension_helper.js";
import { compareVersions } from "./version.js";

// Some notes:
// 1. The update function asserts that each release is versioned in the form "vX.Y" or "vX.Y.Z",
// no other formats are parsed.

/// Constants
const REPO_NAME = "XInTheDark/raycast-g4f";
const LATEST_VER_URL = `https://api.github.com/repos/${REPO_NAME}/releases/latest`;
const autoCheckUpdateInterval = 24 * 60 * 60 * 1000; // interval to check for updates (in ms)

export const get_version = () => {
  return version;
};

export const fetch_github_latest_release = async function () {
  const response = await fetch(LATEST_VER_URL, { method: "GET", headers: { "User-Agent": "raycast-g4f" } });
  if (!response.ok) throw await httpError(response);

  const { tag_name, body = "" } = await response.json();
  if (!tag_name) throw new Error("GitHub did not report a latest version");

  return { version: tag_name.replace("v", "").trim(), body };
};

export const is_up_to_date = (current, latest) => compareVersions(current, latest) >= 0;

export const download_and_install_update = async (setMarkdown = () => undefined) => {
  await showToast(Toast.Style.Animated, "Downloading update", "This may take a short while");
  const directory = getSupportPath();
  // The script is copied out of the assets so that it can be executed.
  fs.copyFileSync(`${getAssetsPath()}/scripts/update.sh`, `${directory}/update.sh`);

  const append = (text) => setMarkdown((previous) => `${previous}\n\n${text}`);
  const child = spawn("bash", ["update.sh"], { cwd: directory, env: DEFAULT_ENV });
  child.stdout.on("data", (data) => append(`### Log:\n${data}`));
  child.stderr.on("data", (data) => append(`### Log:\n${data}`));

  await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`The update script exited with ${code}`))));
  }).then(
    async () => {
      append("# Update successful!");
      await showToast(Toast.Style.Success, "Update successful");
      await popToRoot();
    },
    async (error) => {
      append(`# Update failed\n${error.message}`);
      await showToast(Toast.Style.Failure, "Update failed", error.message);
    }
  );
};

const checkForUpdate = async () => {
  const now = Date.now();
  const last = await Storage.localStorage_read("lastCheckForUpdates", now);
  if (now - last < autoCheckUpdateInterval) return;
  await Storage.localStorage_write("lastCheckForUpdates", now);

  const latest = (await fetch_github_latest_release()).version;
  if (is_up_to_date(get_version(), latest)) return;

  await confirmAlert({
    title: `Update available: version ${latest}`,
    message: "Would you like to update now?",
    icon: Icon.Download,
    primaryAction: { title: "Update", onAction: () => download_and_install_update() },
    dismissAction: { title: "Dismiss" },
  });
};

// Runs after responses, so it must never fail them: being offline is not an error here.
export const autoCheckForUpdates = async () => {
  if (!Preferences["autoCheckForUpdates"]) return;
  try {
    await checkForUpdate();
  } catch (e) {
    console.log("Update check failed:", e.message);
  }
};
