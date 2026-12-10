import { Action, ActionPanel, confirmAlert, Detail, Icon } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

import {
  get_version,
  fetch_github_latest_release,
  is_up_to_date,
  download_and_install_update,
} from "./helpers/update.jsx";
import { init } from "#root/src/api/init.js";

export default function CheckForUpdates() {
  const version = get_version();
  const [markdown, setMarkdown] = useState(`## Current raycast-g4f version: ${version}`);
  const [available, setAvailable] = useState(false);
  const started = useRef(false);

  const append = (text) => setMarkdown((previous) => `${previous}\n\n${text}`);

  const check = async () => {
    await init();
    const release = await fetch_github_latest_release();
    append(`## Latest raycast-g4f version: ${release.version}`);
    if (is_up_to_date(version, release.version)) return append("## raycast-g4f is up to date!");

    setAvailable(true);
    append(`## Update available!\n\n### Release Notes:\n\n${release.body}`);
    await confirmAlert({
      title: `Update available: version ${release.version}`,
      message: "Would you like to update now?",
      icon: Icon.Download,
      primaryAction: { title: "Update", onAction: () => download_and_install_update(setMarkdown) },
    });
  };

  useEffect(() => {
    // Effects can run twice.
    if (started.current) return;
    started.current = true;
    check().catch((e) => append(`## Could not check for updates\n\n${e.message}`));
  }, []);

  return (
    <Detail
      markdown={markdown}
      actions={
        available ? (
          <ActionPanel>
            <Action
              title="Install Update"
              icon={Icon.Download}
              onAction={() => download_and_install_update(setMarkdown)}
            />
          </ActionPanel>
        ) : undefined
      }
    />
  );
}
