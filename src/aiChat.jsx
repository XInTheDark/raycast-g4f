import { Icon, List, showToast, Toast } from "@raycast/api";
import { useEffect, useState, useSyncExternalStore } from "react";

import { createChat, visibleMessages } from "./aiChat/model.js";
import { createRepository } from "./aiChat/repository.js";
import { createChatStore } from "./aiChat/store.js";
import { init } from "./api/init.js";
import { MessagePair } from "./classes/message.js";
import { ChatActionPanel } from "./components/aiChat/ChatActionPanel.jsx";
import { MessageItem } from "./components/aiChat/MessageItem.jsx";
import { current_datetime } from "./helpers/helper.js";
import { help_action_panel } from "./helpers/helpPage.jsx";
import { getAIPresets } from "./helpers/presets.jsx";

// The chat created by "Continue in Chat" in the AI commands.
const chatFromCommand = ({ query, response, provider }) => {
  const { text: prompt, files, webContext } = query;
  return createChat({
    name: `From Quick AI at ${current_datetime()}`,
    provider: provider || undefined,
    messages: [new MessagePair({ prompt, files, webContext, answer: response, finished: true })],
  });
};

const onDamaged = async (recovered) =>
  await showToast(Toast.Style.Failure, recovered ? "A damaged chat was repaired" : "A chat could not be read");

const useChat = (launchContext) => {
  const [store] = useState(() => createChatStore(createRepository({ onDamaged })));
  const [presets, setPresets] = useState([]);
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);

  useEffect(() => {
    (async () => {
      await init();
      setPresets(await getAIPresets());
      const { rebuilt } = await store.load();
      if (rebuilt) await showToast(Toast.Style.Success, "Chat list rebuilt from saved chats");
      if (launchContext?.query) await store.addChat(chatFromCommand(launchContext));
    })().catch(async (e) => {
      console.log(e);
      await showToast(Toast.Style.Failure, "Could not open AI Chat", e.message);
    });
    return () => {
      store.flush();
    };
  }, []);

  return { store, presets, ...state };
};

const ChatDropdown = ({ index, onChange }) => {
  const items = (pinned) =>
    index.chats
      .filter((x) => !!x.pinned === pinned)
      .map((x) => <List.Dropdown.Item title={x.name} value={x.id} key={x.id} />);

  return (
    <List.Dropdown tooltip="Your Chats" onChange={onChange} value={index.currentChat}>
      <List.Dropdown.Section title="Pinned">{items(true)}</List.Dropdown.Section>
      <List.Dropdown.Section>{items(false)}</List.Dropdown.Section>
    </List.Dropdown>
  );
};

export default function AIChat({ launchContext }) {
  const { store, presets, index, chat } = useChat(launchContext);
  const [searchText, setSearchText] = useState("");
  const [showMetadata, setShowMetadata] = useState(false);

  if (!index || !chat) {
    return (
      <List isLoading searchText={searchText} onSearchTextChange={setSearchText}>
        <List.EmptyView icon={Icon.SpeechBubble} title="Ask GPT Anything..." actions={help_action_panel("aiChat")} />
      </List>
    );
  }

  const messages = visibleMessages(chat);
  const actions = (message) => (
    <ChatActionPanel
      {...{ store, chat, message, presets, searchText, setSearchText }}
      onToggleMetadata={() => setShowMetadata((shown) => !shown)}
    />
  );

  return (
    <List
      searchText={searchText}
      onSearchTextChange={setSearchText}
      isShowingDetail={messages.length > 0}
      searchBarPlaceholder="Ask GPT..."
      searchBarAccessory={<ChatDropdown index={index} onChange={(id) => store.select(id)} />}
    >
      {messages.length === 0 ? (
        <List.EmptyView icon={Icon.SpeechBubble} title="Ask GPT Anything..." actions={actions()} />
      ) : (
        messages.map((message) => (
          <MessageItem key={message.id} message={message} showMetadata={showMetadata} actions={actions(message)} />
        ))
      )}
    </List>
  );
}
