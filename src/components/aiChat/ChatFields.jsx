import { Form } from "@raycast/api";

import * as providers from "../../api/providers.js";
import { ProviderItems } from "../../api/data/providers_react.jsx";
import { web_search_mode } from "../../api/tools/web.jsx";
import { current_datetime } from "../../helpers/helper.js";
import { getPreset } from "../../helpers/presets.jsx";

const CREATIVITY = [
  ["None", "0.0"],
  ["Low", "0.3"],
  ["Medium", "0.5"],
  ["High", "0.7"],
  ["Very High", "1.0"],
];

// The settings chosen in the form. A selected preset overrides the other fields.
export const readChatForm = (values, presets) => {
  const source = getPreset(presets, values.preset) ?? values;
  return {
    name: values.chatName.substring(0, 100),
    provider: source.provider,
    systemPrompt: source.systemPrompt,
    options: { creativity: source.creativity, webSearch: source.webSearch },
  };
};

export const ChatFields = ({ chat, presets }) => {
  const defaultPreset = chat ? "" : presets.find((preset) => preset.isDefault)?.name ?? "";

  return (
    <>
      <Form.TextField id="chatName" title="Chat Name" defaultValue={chat?.name ?? `New Chat ${current_datetime()}`} />

      <Form.Dropdown id="preset" title="AI Preset" info="Overrides the options below" defaultValue={defaultPreset}>
        <Form.Dropdown.Item title="None" value="" />
        {presets.map((x) => (
          <Form.Dropdown.Item title={x.name} key={x.name} value={x.name} />
        ))}
      </Form.Dropdown>

      <Form.Dropdown
        id="provider"
        title="Model"
        defaultValue={chat?.provider || providers.default_provider_string("aiChat")}
      >
        <ProviderItems selected={chat?.provider} />
      </Form.Dropdown>

      <Form.Dropdown
        id="webSearch"
        title="Web Search"
        defaultValue={chat?.options?.webSearch ?? web_search_mode("chat")}
      >
        <Form.Dropdown.Item title="Disabled" value="off" />
        <Form.Dropdown.Item title="Automatic" value="auto" />
        <Form.Dropdown.Item title="Always" value="always" />
      </Form.Dropdown>

      <Form.Dropdown
        id="creativity"
        title="Creativity"
        info="Technical tasks like coding need less creativity than open-ended ones"
        defaultValue={chat?.options?.creativity ?? "0.7"}
      >
        {CREATIVITY.map(([title, value]) => (
          <Form.Dropdown.Item title={title} value={value} key={value} />
        ))}
      </Form.Dropdown>

      <Form.TextArea id="systemPrompt" title="System Prompt" defaultValue={chat?.systemPrompt ?? ""} />
    </>
  );
};
