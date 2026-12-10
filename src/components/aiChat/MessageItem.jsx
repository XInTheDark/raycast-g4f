import { List } from "@raycast/api";

import { getFilePath } from "../../helpers/fileProcessor.js";
import { formatDate } from "../../helpers/helper.js";
import { messageMarkdown } from "./messageMarkdown.js";

const fileName = (file) => getFilePath(file).split("/").pop();

const MessageMetadata = ({ message }) => (
  <List.Item.Detail.Metadata>
    {message.files?.length > 0 && <List.Item.Detail.Metadata.Label title="Files" />}
    {message.files?.map((file, i) => (
      <List.Item.Detail.Metadata.Label title="" text={fileName(file)} key={i} />
    ))}
    {message.metadata && <List.Item.Detail.Metadata.Label title="Metadata" />}
    {Object.entries(message.metadata ?? {}).map(
      ([key, value]) =>
        value > 0 && <List.Item.Detail.Metadata.Label title={key.toUpperCase()} text={value.toString()} key={key} />
    )}
  </List.Item.Detail.Metadata>
);

export const MessageItem = ({ message, showMetadata, actions }) => {
  const title = message.first.content || (message.files ?? []).map(fileName).join(", ");

  return (
    <List.Item
      id={message.id.toString()}
      title={title.substring(0, 50)}
      subtitle={formatDate(message.creationDate)}
      detail={
        <List.Item.Detail
          markdown={messageMarkdown(message)}
          metadata={showMetadata ? <MessageMetadata message={message} /> : undefined}
        />
      }
      actions={actions}
    />
  );
};
