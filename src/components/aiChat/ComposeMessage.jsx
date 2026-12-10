import { Action, ActionPanel, Form, useNavigation } from "@raycast/api";
import lodashThrottle from "lodash.throttle";
import { useEffect, useMemo, useState } from "react";

import { resendMessage, sendMessage } from "../../aiChat/generate.js";
import { findMessage } from "../../aiChat/model.js";
import { Preferences } from "../../api/preferences.js";
import { getFilePath } from "../../helpers/fileProcessor.js";
import { PasteAction } from "../actions/pasteAction.jsx";

// Keeps what is being typed with the chat, so that it isn't lost when the form is closed.
const useDraft = (store, chatId) => {
  const save = useMemo(
    () => lodashThrottle((draft) => store.updateChat(chatId, (chat) => ({ ...chat, draft })), 500),
    []
  );
  useEffect(() => () => save.flush(), []);
  return save;
};

// Composes a new message, or edits the message `messageId`.
export const ComposeMessage = ({ store, chatId, messageId, initialText, onSend }) => {
  const { pop } = useNavigation();
  const chat = store.getChat(chatId);
  const editing = findMessage(chat, messageId);
  const saveDraft = useDraft(store, chatId);
  const [input, setInput] = useState(() => ({
    message: editing ? editing.first.content : initialText || chat?.draft || "",
    files: (editing?.files ?? []).map(getFilePath),
  }));

  const submit = async ({ message, files }) => {
    saveDraft.cancel();
    onSend?.();
    pop();
    // Reuse the text already extracted from files that are still attached.
    const attachments = files.map((path) => editing?.files?.find((x) => getFilePath(x) === path) ?? path);
    if (editing) await resendMessage(store, chatId, messageId, { text: message, files: attachments });
    else await sendMessage(store, chatId, { text: message, files: attachments });
  };

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Send to GPT" onSubmit={submit} />
          {PasteAction(setInput)}
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="message"
        title="Message"
        value={input.message}
        onChange={(message) => {
          setInput((previous) => ({ ...previous, message }));
          if (!editing) saveDraft(message);
        }}
        enableMarkdown={Preferences["useMarkdownEditor"]}
      />
      <Form.FilePicker
        id="files"
        title="Upload Files"
        value={input.files}
        onChange={(files) => setInput((previous) => ({ ...previous, files }))}
      />
    </Form>
  );
};
