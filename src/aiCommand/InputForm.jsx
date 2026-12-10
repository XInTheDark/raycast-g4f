import { Action, ActionPanel, Form } from "@raycast/api";

import { Preferences } from "../api/preferences.js";
import { PasteAction } from "../components/actions/pasteAction.jsx";

export const InputForm = ({ title, input, setInput, onSubmit, allowUploadFiles, children }) => (
  <Form
    actions={
      <ActionPanel>
        <Action.SubmitForm onSubmit={onSubmit} />
        {PasteAction(setInput)}
      </ActionPanel>
    }
  >
    <Form.TextArea
      id="query"
      title={title}
      value={input.message}
      onChange={(message) => setInput((previous) => ({ ...previous, message }))}
      enableMarkdown={Preferences["useMarkdownEditor"]}
    />
    {allowUploadFiles && (
      <Form.FilePicker
        id="files"
        title="Upload Files"
        value={input.files}
        onChange={(files) => setInput((previous) => ({ ...previous, files }))}
      />
    )}
    {children}
  </Form>
);
