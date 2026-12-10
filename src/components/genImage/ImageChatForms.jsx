import { Action, ActionPanel, Form, useNavigation } from "@raycast/api";

import { IMAGE_SHAPES } from "../../api/image.js";
import { current_datetime } from "../../helpers/helper.js";
import { help_action } from "../../helpers/helpPage.jsx";
import { addImageChat, createImageChat, updateImageChat } from "../../imageChat/store.js";

export const CreateImageChat = ({ update }) => {
  const { pop } = useNavigation();

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Create Image Chat"
            onSubmit={(values) => {
              update((data) => addImageChat(data, createImageChat({ name: values.chatName, shape: values.shape })));
              pop();
            }}
          />
          {help_action("genImage")}
        </ActionPanel>
      }
    >
      <Form.TextField id="chatName" title="Chat Name" defaultValue={`New Image Chat ${current_datetime()}`} />
      <Form.Dropdown id="shape" title="Shape" defaultValue="square">
        {Object.entries(IMAGE_SHAPES).map(([value, { title }]) => (
          <Form.Dropdown.Item title={title} value={value} key={value} />
        ))}
      </Form.Dropdown>
    </Form>
  );
};

export const RenameImageChat = ({ chat, update }) => {
  const { pop } = useNavigation();

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Rename Image Chat"
            onSubmit={({ chatName }) => {
              update((data) => updateImageChat(data, chat.id, (x) => ({ ...x, name: chatName })));
              pop();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.TextField id="chatName" title="Chat Name" defaultValue={chat.name} />
    </Form>
  );
};
