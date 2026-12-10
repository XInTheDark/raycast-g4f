import { Action, ActionPanel, Color, Icon, List, useNavigation } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";

import { searchChats } from "../../aiChat/search.js";

const TAGS = {
  user: { value: "You", color: Color.Orange },
  assistant: { value: "Assistant", color: Color.Green },
  chat: { value: "Chat", color: Color.Blue },
};

export const SearchInChats = ({ store }) => {
  const { pop } = useNavigation();
  const [searchText, setSearchText] = useState("");
  const [chats, setChats] = useState(null);

  // Load every chat once, then search in memory.
  useEffect(() => {
    (async () => {
      const loaded = [];
      for (const { id } of store.getSnapshot().index.chats) loaded.push(await store.loadChat(id));
      setChats(loaded);
    })();
  }, []);

  const results = useMemo(() => searchChats(chats ?? [], searchText), [chats, searchText]);

  return (
    <List
      isLoading={chats === null}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Search in chats..."
      filtering={false}
      throttle
    >
      {searchText.trim().length < 2 ? (
        <List.EmptyView title="Start typing to search" icon={Icon.MagnifyingGlass} />
      ) : results.length === 0 ? (
        <List.EmptyView title="No results found" icon={Icon.XMarkCircle} />
      ) : (
        results.map(({ key, chat, type, date, preview }) => (
          <List.Item
            key={key}
            title={chat.name.length > 20 ? `${chat.name.substring(0, 20)}...` : chat.name}
            subtitle={preview}
            accessories={[{ date }, { tag: TAGS[type] }]}
            actions={
              <ActionPanel>
                <Action
                  title="Open Chat"
                  icon={Icon.Message}
                  onAction={async () => {
                    pop();
                    await store.select(chat.id);
                  }}
                />
              </ActionPanel>
            }
          />
        ))
      )}
    </List>
  );
};
