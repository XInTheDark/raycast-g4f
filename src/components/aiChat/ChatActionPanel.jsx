import { Action, ActionPanel, Icon, showToast, Toast } from "@raycast/api";

import { sendMessage } from "../../aiChat/generate.js";
import { createChat } from "../../aiChat/model.js";
import { help_action } from "../../helpers/helpPage.jsx";
import { ChatSettings } from "./ChatForms.jsx";
import { ComposeMessage } from "./ComposeMessage.jsx";
import { DangerActions, ManageChatActions } from "./ManageChatActions.jsx";
import { MessageActions } from "./MessageActions.jsx";

const duplicate = async (store, chat) => {
  const { id, creationDate } = createChat();
  await store.addChat({ ...structuredClone(chat), id, creationDate, name: `Copy of ${chat.name}`, pinned: false });
  await showToast(Toast.Style.Success, "Chat duplicated");
};

const CurrentChatActions = ({ store, chat, message, presets, onToggleMetadata }) => {
  const pinned = store.getSnapshot().index.chats.find((x) => x.id === chat.id)?.pinned;

  return (
    <ActionPanel.Section title="Current Chat">
      {store.runs.isGenerating(chat.id) && (
        <Action
          title="Stop Response"
          icon={Icon.Pause}
          onAction={() => store.runs.stop(chat.id)}
          shortcut={{ modifiers: ["cmd", "shift", "opt"], key: "/" }}
        />
      )}
      {message && <MessageActions store={store} chatId={chat.id} message={message} />}
      <Action.Push
        icon={Icon.Gear}
        title="Chat Settings"
        target={<ChatSettings store={store} chatId={chat.id} presets={presets} />}
        shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
      />
      <Action
        icon={Icon.Tack}
        title={pinned ? "Unpin Chat" : "Pin Chat"}
        onAction={() => store.togglePin(chat.id)}
        shortcut={{ modifiers: ["cmd", "shift"], key: "p" }}
      />
      <Action
        icon={Icon.Duplicate}
        title="Duplicate Chat"
        onAction={() => duplicate(store, chat)}
        shortcut={{ modifiers: ["cmd", "shift"], key: "d" }}
      />
      <Action
        icon={Icon.Info}
        title="Show Metadata"
        onAction={onToggleMetadata}
        shortcut={{ modifiers: ["cmd", "shift"], key: "i" }}
      />
    </ActionPanel.Section>
  );
};

export const ChatActionPanel = (props) => {
  const { store, chat, presets, searchText, setSearchText } = props;

  return (
    <ActionPanel>
      <Action
        icon={Icon.Message}
        title="Send to GPT"
        onAction={async () => {
          const text = searchText;
          setSearchText("");
          await sendMessage(store, chat.id, { text });
        }}
      />
      <Action.Push
        icon={Icon.BlankDocument}
        title="Compose Message"
        target={
          <ComposeMessage store={store} chatId={chat.id} initialText={searchText} onSend={() => setSearchText("")} />
        }
      />
      <CurrentChatActions {...props} />
      <ManageChatActions store={store} chat={chat} presets={presets} />
      <DangerActions store={store} chatId={chat.id} />
      {help_action("aiChat")}
    </ActionPanel>
  );
};
