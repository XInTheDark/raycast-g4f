import { closeMainWindow, launchCommand, LaunchType, showToast, Toast } from "@raycast/api";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getSupportPath } from "./helpers/extension_helper.js";

// Note how this command is a very special case: it is a "no-view" type command,
// which means it does not return any UI view, and instead calls askAI to handle the rendering.
// This is because the function is async, and async functions are only permitted in no-view commands.
export default async function AskAboutScreenContent(props) {
  await closeMainWindow();
  const path = `${getSupportPath()}/screenshot.png`;
  try {
    await promisify(execFile)("/usr/sbin/screencapture", ["-x", path]);
  } catch (e) {
    await showToast(Toast.Style.Failure, "Could not capture the screen", e.message);
    return;
  }

  await launchCommand({
    name: "askAI",
    type: LaunchType.UserInitiated,
    context: {
      props: props,
      params: {
        commandId: "askAboutScreenContent",
        allowPaste: true,
        requireQuery: true,
        showFormText: "Query",
        defaultFiles: [path],
      },
    },
  });
}
