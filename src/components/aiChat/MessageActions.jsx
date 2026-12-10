import { Action, Clipboard, confirmAlert, Icon, showToast, Toast } from "@raycast/api";

import { resendMessage } from "../../aiChat/generate.js";
import { removeMessage } from "../../aiChat/model.js";
import { ComposeMessage } from "./ComposeMessage.jsx";
import { ViewResponse } from "./ViewResponse.jsx";

const confirmResend = async (message) =>
  message.finished !== false ||
  (await confirmAlert({
    title: "Are you sure?",
    message: "Response is still loading. Are you sure you want to regenerate it?",
    icon: Icon.ArrowClockwise,
    primaryAction: { title: "Resend" },
  }));

const deleteMessage = async (store, chatId, messageId) =>
  await confirmAlert({
    title: "Are you sure?",
    message: "You cannot recover deleted messages!",
    icon: Icon.Trash,
    primaryAction: {
      title: "Delete Message",
      style: Action.Style.Destructive,
      onAction: async () => {
        store.updateChat(chatId, (chat) => removeMessage(chat, messageId));
        await store.flush(chatId);
        await showToast(Toast.Style.Success, "Message deleted");
      },
    },
  });

export const MessageActions = ({ store, chatId, message }) => {
  const view = { store, chatId, messageId: message.id };

  return (
    <>
      <Action
        icon={Icon.Clipboard}
        title="Copy Response"
        onAction={async () => {
          await Clipboard.copy(message.second.content);
          await showToast(Toast.Style.Success, "Response copied");
        }}
        shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
      />
      <Action.Push
        icon={Icon.Maximize}
        title="View Response"
        target={<ViewResponse {...view} />}
        shortcut={{ modifiers: ["cmd"], key: "f" }}
      />
      <Action.Push
        icon={Icon.Maximize}
        title="View as Plain Text"
        target={<ViewResponse {...view} plainText />}
        shortcut={{ modifiers: ["cmd", "shift"], key: "f" }}
      />
      <Action
        icon={Icon.ArrowClockwise}
        title="Resend Message"
        onAction={async () => {
          if (await confirmResend(message)) await resendMessage(store, chatId, message.id);
        }}
        shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
      />
      <Action.Push
        icon={Icon.TextCursor}
        title="Edit Message"
        target={<ComposeMessage {...view} />}
        shortcut={{ modifiers: ["cmd"], key: "e" }}
      />
      <Action
        icon={Icon.Trash}
        title="Delete Message"
        onAction={() => deleteMessage(store, chatId, message.id)}
        shortcut={{ modifiers: ["shift"], key: "delete" }}
      />
    </>
  );
};
