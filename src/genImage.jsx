import { Icon, List } from "@raycast/api";
import { useState } from "react";

import { ImageActions } from "./components/genImage/ImageActions.jsx";
import { formatDate } from "./helpers/helper.js";
import { useImageChats } from "./imageChat/useImageChats.js";

const toMarkdown = ({ answer, error, finished }) => {
  if (answer) return `![Image](${encodeURI(answer)}?raycast-height=350)`;
  if (error) return `**Generation failed**\n\n${error}`;
  return finished ? "" : "Generating image...";
};

export default function GenImage() {
  const { data, update, generate } = useImageChats();
  const [searchText, setSearchText] = useState("");

  if (!data) return <List isLoading searchText={searchText} onSearchTextChange={setSearchText} />;

  const chat = data.chats.find((x) => x.id === data.currentChat) ?? data.chats[0];
  const onSubmit = async () => {
    const prompt = searchText.trim();
    if (!prompt) return;
    setSearchText("");
    await generate(chat.id, prompt);
  };
  const actions = (message) => <ImageActions {...{ data, chat, message, update, generate, onSubmit }} />;

  return (
    <List
      isShowingDetail={chat.messages.length > 0}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Generate image..."
      searchBarAccessory={
        <List.Dropdown
          tooltip="Your Image Chats"
          value={chat.id}
          onChange={(id) => update((current) => ({ ...current, currentChat: id }))}
        >
          {data.chats.map((x) => (
            <List.Dropdown.Item title={x.name} value={x.id} key={x.id} />
          ))}
        </List.Dropdown>
      }
    >
      {chat.messages.length === 0 ? (
        <List.EmptyView icon={Icon.Stars} title="Imagine Anything..." actions={actions()} />
      ) : (
        chat.messages.map((message) => (
          <List.Item
            key={message.id}
            title={message.prompt}
            subtitle={formatDate(message.creationDate)}
            detail={<List.Item.Detail markdown={toMarkdown(message)} />}
            actions={actions(message)}
          />
        ))
      )}
    </List>
  );
}
