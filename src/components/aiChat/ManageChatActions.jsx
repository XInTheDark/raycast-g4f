import { Action, ActionPanel, Clipboard, confirmAlert, Icon, showToast, Toast } from "@raycast/api";

import { createChat } from "../../aiChat/model.js";
import { current_datetime } from "../../helpers/helper.js";
import { CreateChat, ImportChat } from "./ChatForms.jsx";
import { SearchInChats } from "./searchInChats.jsx";

const SwitchActions = ({ store }) =>
  [
    ["Next Chat", Icon.ArrowDown, 1, "arrowDown", "No chats after current"],
    ["Previous Chat", Icon.ArrowUp, -1, "arrowUp", "No chats before current"],
  ].map(([title, icon, offset, key, failure]) => (
    <Action
      key={key}
      icon={icon}
      title={title}
      onAction={async () => {
        if (!(await store.selectAdjacent(offset))) await showToast(Toast.Style.Failure, failure);
      }}
      shortcut={{ modifiers: ["cmd", "shift"], key }}
    />
  ));

export const ManageChatActions = ({ store, chat, presets }) => (
  <ActionPanel.Section title="Manage Chats">
    <Action.Push
      icon={Icon.PlusCircle}
      title="Create Chat"
      target={<CreateChat store={store} presets={presets} />}
      shortcut={{ modifiers: ["cmd"], key: "n" }}
    />
    <Action
      icon={Icon.PlusTopRightSquare}
      title="Quickly Create Chat"
      onAction={async () => {
        await store.addChat(createChat({ name: `New Chat ${current_datetime()}` }));
        await showToast(Toast.Style.Success, "Chat created");
      }}
      shortcut={{ modifiers: ["cmd", "shift"], key: "n" }}
    />
    <SwitchActions store={store} />
    <Action.Push
      icon={Icon.MagnifyingGlass}
      title="Search in Chats"
      target={<SearchInChats store={store} />}
      shortcut={{ modifiers: ["cmd", "shift"], key: "k" }}
    />
    <Action.Push icon={Icon.Upload} title="Import Chat" target={<ImportChat store={store} />} />
    <Action
      icon={Icon.Download}
      title="Export Chat"
      onAction={async () => {
        await Clipboard.copy(JSON.stringify(chat));
        await showToast(Toast.Style.Success, "Chat data copied");
      }}
    />
  </ActionPanel.Section>
);

const confirmDestructive = async (title, message, onAction) =>
  await confirmAlert({
    title: "Are you sure?",
    message,
    icon: Icon.Trash,
    primaryAction: { title, style: Action.Style.Destructive, onAction },
  });

const deleteAll = async (store) =>
  await confirmDestructive("Delete ALL Chats Forever", "You cannot recover deleted chats!", async () => {
    await confirmDestructive("Delete ALL Chats Forever", "Please confirm that you want to delete all chats!", () =>
      store.clearAll()
    );
  });

export const DangerActions = ({ store, chatId }) => (
  <ActionPanel.Section title="Danger zone">
    <Action
      icon={Icon.Trash}
      title="Delete Chat"
      style={Action.Style.Destructive}
      shortcut={{ modifiers: ["cmd", "shift"], key: "delete" }}
      onAction={() =>
        confirmDestructive("Delete Chat Forever", "You cannot recover this chat.", async () => {
          await store.removeChats([chatId]);
          await showToast(Toast.Style.Success, "Chat deleted");
        })
      }
    />
    <Action
      icon={Icon.Trash}
      title="Delete All Chats"
      style={Action.Style.Destructive}
      onAction={() => deleteAll(store)}
    />
  </ActionPanel.Section>
);
