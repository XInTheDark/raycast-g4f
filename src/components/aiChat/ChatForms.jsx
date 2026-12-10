import { Action, ActionPanel, Form, showToast, Toast, useNavigation } from "@raycast/api";

import { applySettings, createChat, importChat } from "../../aiChat/model.js";
import { ChatFields, readChatForm } from "./ChatFields.jsx";

const SubmitForm = ({ title, onSubmit, children }) => (
  <Form
    actions={
      <ActionPanel>
        <Action.SubmitForm title={title} onSubmit={onSubmit} />
      </ActionPanel>
    }
  >
    {children}
  </Form>
);

export const CreateChat = ({ store, presets }) => {
  const { pop } = useNavigation();
  const submit = async (values) => {
    pop();
    await store.addChat(createChat(readChatForm(values, presets)));
  };

  return (
    <SubmitForm title="Create Chat" onSubmit={submit}>
      <ChatFields presets={presets} />
    </SubmitForm>
  );
};

export const ChatSettings = ({ store, chatId, presets }) => {
  const { pop } = useNavigation();
  const submit = async (values) => {
    pop();
    store.updateChat(chatId, (chat) => applySettings(chat, readChatForm(values, presets)));
    await store.flush(chatId);
    await showToast(Toast.Style.Success, "Chat settings saved");
  };

  return (
    <SubmitForm title="Save" onSubmit={submit}>
      <ChatFields chat={store.getChat(chatId)} presets={presets} />
    </SubmitForm>
  );
};

export const ImportChat = ({ store }) => {
  const { pop } = useNavigation();
  const submit = async ({ data }) => {
    try {
      await store.addChat(importChat(data));
      await showToast(Toast.Style.Success, "Chat imported");
      pop();
    } catch (e) {
      await showToast(Toast.Style.Failure, "Failed to import chat", e.message);
    }
  };

  return (
    <SubmitForm title="Import Chat" onSubmit={submit}>
      <Form.TextArea id="data" title="Chat Data" />
    </SubmitForm>
  );
};
