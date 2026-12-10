import { Action, ActionPanel, Clipboard, confirmAlert, Icon, showInFinder, showToast, Toast } from "@raycast/api";

import { help_action } from "../../helpers/helpPage.jsx";
import { adjacentChatId } from "../../helpers/chatList.js";
import * as store from "../../imageChat/store.js";
import { CreateImageChat, RenameImageChat } from "./ImageChatForms.jsx";

const confirmDestructive = async (title, message, onConfirm) =>
  await confirmAlert({
    title: "Are you sure?",
    message,
    icon: Icon.Trash,
    primaryAction: { title, style: Action.Style.Destructive, onAction: onConfirm },
  });

const ImageEntryActions = ({ chat, message, update, generate }) => {
  // The old image is only removed once there is a new one to take its place.
  const regenerate = async () => {
    if (!message.answer) update((data) => store.removeMessage(data, chat.id, message.id));
    if ((await generate(chat.id, message.prompt)) && message.answer) await remove();
  };
  const remove = async () => {
    update((data) => store.removeMessage(data, chat.id, message.id));
    await store.deleteImage(message.answer);
  };

  return (
    <ActionPanel.Section title="Image">
      {message.answer && (
        <>
          <Action
            icon={Icon.Folder}
            title="Show in Finder"
            onAction={() => showInFinder(message.answer).catch(() => showToast(Toast.Style.Failure, "Image not found"))}
            shortcut={{ modifiers: ["cmd", "shift"], key: "enter" }}
          />
          <Action
            icon={Icon.Clipboard}
            title="Copy Image"
            onAction={async () => {
              await Clipboard.copy({ file: message.answer });
              await showToast(Toast.Style.Success, "Image copied");
            }}
            shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
          />
        </>
      )}
      <Action
        icon={Icon.ArrowClockwise}
        title="Regenerate Image"
        onAction={regenerate}
        shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
      />
      <Action
        icon={Icon.Trash}
        title="Delete Image"
        onAction={() => confirmDestructive("Delete Image", "You cannot recover deleted images!", remove)}
        shortcut={{ modifiers: ["shift"], key: "delete" }}
      />
    </ActionPanel.Section>
  );
};

const SwitchChatActions = ({ data, update }) =>
  [
    ["Next Image Chat", Icon.ArrowDown, 1, "arrowDown"],
    ["Previous Image Chat", Icon.ArrowUp, -1, "arrowUp"],
  ].map(([title, icon, offset, key]) => (
    <Action
      key={key}
      icon={icon}
      title={title}
      onAction={async () => {
        const id = adjacentChatId(data.chats, data.currentChat, offset);
        if (id) update((current) => ({ ...current, currentChat: id }));
        else await showToast(Toast.Style.Failure, "No more chats in that direction");
      }}
      shortcut={{ modifiers: ["cmd", "shift"], key }}
    />
  ));

const DangerActions = ({ chat, update }) => (
  <ActionPanel.Section title="Danger zone">
    <Action
      icon={Icon.Trash}
      title="Delete Image Chat"
      style={Action.Style.Destructive}
      shortcut={{ modifiers: ["cmd", "shift"], key: "delete" }}
      onAction={() =>
        confirmDestructive("Delete Image Chat Forever", "You cannot recover this chat.", async () => {
          update((data) => store.removeImageChat(data, chat.id));
          await store.deleteChatImages(chat.id);
        })
      }
    />
    <Action
      icon={Icon.Trash}
      title="Delete All Image Chats"
      style={Action.Style.Destructive}
      onAction={() =>
        confirmDestructive(
          "Delete ALL Chats Forever",
          "All image chats and their images will be deleted.",
          async () => {
            update(() => store.defaultImageData());
            await store.deleteAllImages();
          }
        )
      }
    />
  </ActionPanel.Section>
);

export const ImageActions = ({ data, chat, message, update, generate, onSubmit }) => (
  <ActionPanel>
    <Action icon={Icon.Message} title="Generate Image" onAction={onSubmit} />
    {message && <ImageEntryActions chat={chat} message={message} update={update} generate={generate} />}
    <ActionPanel.Section title="Manage Image Chats">
      <Action.Push
        icon={Icon.PlusCircle}
        title="Create Image Chat"
        target={<CreateImageChat update={update} />}
        shortcut={{ modifiers: ["cmd"], key: "n" }}
      />
      <Action.Push
        icon={Icon.Pencil}
        title="Rename Chat"
        target={<RenameImageChat chat={chat} update={update} />}
        shortcut={{ modifiers: ["cmd", "shift"], key: "m" }}
      />
      <SwitchChatActions data={data} update={update} />
    </ActionPanel.Section>
    <DangerActions chat={chat} update={update} />
    {help_action("genImage")}
  </ActionPanel>
);
