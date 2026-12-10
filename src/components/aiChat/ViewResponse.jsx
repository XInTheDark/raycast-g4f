import { Action, ActionPanel, Detail, useNavigation } from "@raycast/api";
import { useSyncExternalStore } from "react";

import { findMessage } from "../../aiChat/model.js";
import { plainTextMarkdown } from "../../helpers/markdown.js";
import { messageMarkdown } from "./messageMarkdown.js";

// A pushed view isn't re-rendered by the list below it, so it follows the store itself.
export const ViewResponse = ({ store, chatId, messageId, plainText = false }) => {
  const { pop } = useNavigation();
  const message = useSyncExternalStore(store.subscribe, () => findMessage(store.getChat(chatId), messageId));
  const markdown = message ? messageMarkdown(message, plainText ? plainTextMarkdown : undefined) : "";

  return (
    <Detail
      markdown={markdown}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy Response" content={message?.second.content ?? ""} />
          <Action title="Return to Chat" onAction={pop} shortcut={{ modifiers: ["cmd"], key: "f" }} />
        </ActionPanel>
      }
    />
  );
};
