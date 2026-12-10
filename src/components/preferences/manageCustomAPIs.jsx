import { getModels } from "../../api/Providers/special/custom_openai.js";
import { getCustomAPIInfo, updateCustomAPIInfo } from "#root/src/api/providers_custom.js";

import { help_action } from "../../helpers/helpPage.jsx";

import { Form, ActionPanel, Action, showToast, Toast, useNavigation, List, Icon, confirmAlert } from "@raycast/api";

import { Preferences } from "#root/src/api/preferences.js";
import { updatePreferences } from "#root/src/helpers/preferences_helper.js";

import { useState, useEffect } from "react";

const EditAPIConfig = ({ customAPIData, setCustomAPIData, url }) => {
  const APIData = customAPIData[url] || {};
  const { pop } = useNavigation();

  const [manualSetModels, setManualSetModels] = useState(!!APIData?.manualSetModels);

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Save"
            onSubmit={async (values) => {
              await showToast(Toast.Style.Animated, "Saving");

              values.url = values.url.trim();
              if (!/^https?:\/\//.test(values.url)) {
                await showToast(Toast.Style.Failure, "The base URL must start with http:// or https://");
                return;
              }

              try {
                values.config = JSON.parse(values.config);
                values.models_config = JSON.parse(values.models_config);
              } catch (e) {
                await showToast(Toast.Style.Failure, "Invalid JSON in config");
                return;
              }

              if (manualSetModels) {
                values.models = values.manualModels
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean);
              } else if (values.refreshModels || values.url !== url || (APIData.models || []).length === 0) {
                // load models
                let models;
                try {
                  models = await getModels(values.url, values.apiKey, values.type);
                } catch (e) {
                  console.log(e);
                  await showToast(Toast.Style.Failure, "Failed to fetch models", e.message);
                  return;
                }

                values.models = models;
              }

              // Update data
              setCustomAPIData({ ...customAPIData, [url]: undefined, [values.url]: { ...APIData, ...values } });

              await showToast(Toast.Style.Success, "Configuration saved");
              pop();
            }}
          />
          {help_action("customAPI")}
        </ActionPanel>
      }
    >
      <Form.Description text="Configure a custom OpenAI-compatible API." />
      <Form.TextField
        id="url"
        title="API Base URL"
        info={"Make sure to include http:// or https://"}
        defaultValue={APIData.url}
      />
      <Form.TextField id="name" title="API Name" defaultValue={APIData.name} />
      <Form.PasswordField id="apiKey" title="API Key" defaultValue={APIData.apiKey} />

      <Form.Dropdown id="type" title="Type" defaultValue={APIData.type}>
        <Form.Dropdown.Item title="OpenAI" value="OpenAI" />
        <Form.Dropdown.Item title="Anthropic" value="Anthropic" />
      </Form.Dropdown>

      {/* Options */}
      <Form.Checkbox
        id="refreshModels"
        title="Options"
        label="Refresh Models List"
        defaultValue={false}
        info="Check this to refresh the models list. This will take a few seconds."
      />
      <Form.Checkbox
        id="manualSetModels"
        label="Manually Set Models..."
        value={manualSetModels}
        onChange={setManualSetModels}
        info="Check this to manually set the models list."
      />
      {manualSetModels && (
        <Form.TextField
          id="manualModels"
          title="Models"
          defaultValue={(APIData.models || []).join(", ")}
          info="Comma-separated list of models. Example: gpt-4, gpt-4o"
        />
      )}
      <Form.TextArea
        id="config"
        title="Config (JSON)"
        defaultValue={JSON.stringify(APIData.config || {}, null, 4)}
        info="Must be a valid JSON object. Example: { 'max_tokens': 4096, 'temperature': 0.7 }"
      />
      <Form.TextArea
        id="models_config"
        title="Models Config (JSON)"
        defaultValue={JSON.stringify(APIData.models_config || {}, null, 4)}
        info="Model-specific config. Must be a valid JSON object. Example: { 'gpt-4': { 'max_tokens': 8192 }, 'gpt-3.5-turbo': { 'max_tokens': 4096 } }"
      />
    </Form>
  );
};

export const ManageCustomAPIs = () => {
  const [customAPIData, setCustomAPIData] = useState(null);

  useEffect(() => {
    (async () => {
      let data = await getCustomAPIInfo();
      setCustomAPIData(data);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      if (!customAPIData) return;
      await updateCustomAPIInfo(customAPIData);
    })();
  }, [customAPIData]);

  if (!customAPIData) {
    return (
      <List isLoading={true}>
        <List.EmptyView />
      </List>
    );
  }

  // Entries of other kinds (Raycast AI) are managed on their own screens.
  const entries = Object.entries(customAPIData).filter(
    ([, data]) => data && (!data.provider || data.provider === "CustomOpenAI")
  );
  const addAPI = (
    <Action.Push
      title="Add API"
      icon={Icon.PlusCircle}
      target={<EditAPIConfig customAPIData={customAPIData} setCustomAPIData={setCustomAPIData} url="" />}
      shortcut={{ modifiers: ["cmd"], key: "n" }}
    />
  );
  const deleteAPI = async (url) =>
    await confirmAlert({
      title: "Are you sure?",
      message: "You cannot recover this API.",
      icon: Icon.Trash,
      primaryAction: {
        title: "Delete API Forever",
        style: Action.Style.Destructive,
        onAction: () => {
          const newData = { ...customAPIData };
          delete newData[url];
          setCustomAPIData(newData);
        },
      },
    });

  return (
    <List>
      {entries.map(([url, data]) => (
        <List.Item
          title={data.name || url}
          accessories={data.name ? [{ tag: url }] : []}
          key={url}
          actions={
            <ActionPanel>
              <Action.Push
                title="Edit"
                icon={Icon.Pencil}
                target={<EditAPIConfig customAPIData={customAPIData} setCustomAPIData={setCustomAPIData} url={url} />}
              />
              {addAPI}
              <Action
                title="Delete API"
                style={Action.Style.Destructive}
                icon={Icon.Trash}
                onAction={() => deleteAPI(url)}
                shortcut={{ modifiers: ["cmd", "shift"], key: "delete" }}
              />
              {help_action("customAPI")}
            </ActionPanel>
          }
        />
      ))}
      {entries.length === 0 && (
        <List.Item
          title="Add custom API..."
          actions={
            <ActionPanel>
              {addAPI}
              {help_action("customAPI")}
            </ActionPanel>
          }
        />
      )}
    </List>
  );
};

export const ManageGoogleGeminiAPI = () => {
  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Save"
            onSubmit={async (values) => {
              await updatePreferences("GeminiAPIKeys", values.apiKeys);
              await showToast(Toast.Style.Success, "Configuration saved");
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Configure the Google Gemini API." />
      <Form.PasswordField
        id="apiKeys"
        title="API Keys"
        info={
          "Free keys: aistudio.google.com/apikey. Only used by Google Gemini models. Separate multiple keys with commas."
        }
        defaultValue={Preferences["GeminiAPIKeys"]}
      />
    </Form>
  );
};

export const ManageRaycastAIAPI = () => {
  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Save"
            onSubmit={async (values) => {
              await updatePreferences("RaycastAIEnabled", values.enabled);

              // update custom APIs
              const url = "raycastAI://";
              let entry;
              if (values.enabled) {
                const { RaycastAIModels } = await import("#root/src/api/Providers/special/raycast_ai.js");
                entry = {
                  name: "Raycast AI",
                  provider: "RaycastAI",
                  url: url,
                  models: RaycastAIModels,
                };
              } else {
                entry = null;
              }

              const customAPIData = await getCustomAPIInfo();
              if (entry) {
                customAPIData[url] = entry;
              } else {
                delete customAPIData[url];
              }
              await updateCustomAPIInfo(customAPIData);

              await showToast(Toast.Style.Success, "Configuration saved");
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Configure the Raycast AI API." />
      <Form.Checkbox id="enabled" label="Enable Raycast AI" defaultValue={Preferences["RaycastAIEnabled"] || false} />
    </Form>
  );
};
