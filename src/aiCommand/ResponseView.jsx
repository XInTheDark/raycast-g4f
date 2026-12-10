import { Action, ActionPanel, confirmAlert, Detail, Icon, Keyboard, launchCommand, LaunchType } from "@raycast/api";

import { Preferences } from "../api/preferences.js";
import { help_action } from "../helpers/helpPage.jsx";
import { plainTextMarkdown } from "../helpers/markdown.js";

const toMarkdown = ({ response, error, isLoading }, plainText) => {
  const text = `${response}${isLoading && response && Preferences["useCursorIcon"] ? " ●" : ""}`;
  const body = text && plainText ? plainTextMarkdown(text) : text;
  if (!error) return body;
  return `${body}\n\n## Could not get a response\n\n${error}\n\nTry again, or choose another model in Preferences.`;
};

// Copy and paste use the response itself, not its rendering.
const OutputActions = ({ response, allowPaste }) => {
  const shortcut = allowPaste ? undefined : { modifiers: ["cmd", "shift"], key: "v" };
  const paste = <Action.Paste content={response} shortcut={shortcut} />;
  return (
    <>
      {allowPaste && paste}
      <Action.CopyToClipboard shortcut={Keyboard.Shortcut.Common.Copy} content={response} />
      {!allowPaste && paste}
    </>
  );
};

const continueInChat = async ({ request, response }) =>
  await launchCommand({
    name: "aiChat",
    type: LaunchType.UserInitiated,
    context: {
      query: { text: request.prompt, files: request.files, webContext: request.webContext },
      response,
      provider: request.provider,
    },
  });

const resend = async (ai) => {
  if (ai.isLoading) {
    const confirmed = await confirmAlert({
      title: "Are you sure?",
      message: "Response is still loading. Are you sure you want to regenerate it?",
      icon: Icon.ArrowClockwise,
      primaryAction: { title: "Resend" },
    });
    if (!confirmed) return;
  }
  await ai.run(ai.request);
};

export const ResponseView = ({ ai, allowPaste, plainText }) => (
  <Detail
    isLoading={ai.isLoading}
    markdown={toMarkdown(ai, plainText)}
    actions={
      <ActionPanel>
        {ai.response && <OutputActions response={ai.response} allowPaste={allowPaste} />}
        {ai.request && (
          <>
            <Action
              title="Continue in Chat"
              icon={Icon.Message}
              shortcut={{ modifiers: ["cmd"], key: "j" }}
              onAction={() => continueInChat(ai)}
            />
            <Action
              title="Resend Message"
              icon={Icon.ArrowClockwise}
              shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
              onAction={() => resend(ai)}
            />
          </>
        )}
        {ai.isLoading && (
          <Action
            title="Stop Response"
            icon={Icon.Pause}
            onAction={ai.stop}
            shortcut={{ modifiers: ["cmd", "shift", "opt"], key: "/" }}
          />
        )}
        {help_action()}
      </ActionPanel>
    }
  />
);
