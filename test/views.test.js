// Mounts the real command components and drives them as a user would.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";

import { loadViews, render, until } from "./helpers/render.js";
import { sendSSE, startServer } from "./helpers/server.js";

const m = await loadViews(
  `
  export { default as AIChat } from "#root/src/aiChat.jsx";
  export { default as AskAI } from "#root/src/askAI.jsx";
  export { default as Summarize } from "#root/src/summarize.jsx";
  export { default as Format } from "#root/src/format.jsx";
  export { default as Translate } from "#root/src/translate.jsx";
  export { default as GenImage } from "#root/src/genImage.jsx";
  export { default as CustomAICommands } from "#root/src/customAICommands.jsx";
  export { default as Preferences } from "#root/src/preferences.jsx";
  export { customAPItoKey } from "#root/src/api/providers_custom.js";
`,
  { "tools/ddgs.js": "ddgs.js", "api/image.js": "image.js" }
);

const state = globalThis.raycast;
let server;

before(async () => {
  server = await startServer((_, res) => sendSSE(res, [{ choices: [{ delta: { content: "Hello `there`" } }] }]));
  const api = { url: server.url, name: "Local", models: ["model-a"] };
  const provider = m.customAPItoKey(api, "model-a");
  state.storage.set("customAPIs", JSON.stringify({ [server.url]: api }));
  state.storage.set("Preferences", JSON.stringify({ defaultProvider: provider, autoCheckForUpdates: false }));
});
after(() => server.close());
beforeEach(() => {
  state.confirm = true;
  state.selectedText = "";
  server.requests.length = 0;
});

const sentContent = () => server.requests.at(-1).body.messages.at(-1).content;

describe("AI Chat", () => {
  let view;
  const items = () => view.all("List.Item");
  const markdown = () => view.all("List.Item.Detail")[0]?.props.markdown;
  const action = async (title) => await view.run("onAction", "Action", { title });

  test("sends a message from the search bar", async () => {
    view = await render(m.AIChat);
    await until(() => view.all("List.EmptyView").length === 1 && view.all("Action", { title: "Send to GPT" }).length);
    await view.run("onSearchTextChange", "List", {}, "hi");
    await action("Send to GPT");

    await until(() => markdown() === "Hello `there`");
    assert.equal(items()[0].props.title, "hi");
    assert.equal(sentContent(), "hi");
  });

  test("message and chat actions work", async () => {
    await action("Copy Response");
    await action("Show Metadata");
    assert.ok(view.all("List.Item.Detail.Metadata").length > 0);
    await action("Pin Chat");
    assert.equal(view.all("Action", { title: "Unpin Chat" }).length, 1);
    await action("Resend Message");
    await until(() => server.requests.length === 1 && markdown() === "Hello `there`");
  });

  test("the response view follows the message, also as plain text", async () => {
    const response = await view.open("View Response");
    assert.equal(response.one("Detail").props.markdown, "Hello `there`");
    const plain = await view.open("View as Plain Text");
    assert.match(plain.one("Detail").props.markdown, /^```\nHello `there`\n```$/);
  });

  test("composing and editing send what was typed", async () => {
    const edit = await view.open("Edit Message");
    assert.equal(edit.one("Form.TextArea", { id: "message" }).props.value, "hi");
    await edit.run("onSubmit", "Action.SubmitForm", {}, { message: "edited", files: [] });
    await until(() => items()[0].props.title === "edited");
    assert.equal(items().length, 1);

    const compose = await view.open("Compose Message");
    await compose.run("onSubmit", "Action.SubmitForm", {}, { message: "again", files: [] });
    await until(() => items().length === 2);
  });

  test("chat forms create, configure and import chats", async () => {
    const settings = await view.open("Chat Settings");
    await settings.run(
      "onSubmit",
      "Action.SubmitForm",
      {},
      {
        chatName: "Renamed",
        preset: "",
        provider: settings.one("Form.Dropdown", { id: "provider" }).props.defaultValue,
        webSearch: "off",
        creativity: "0.3",
        systemPrompt: "Be brief",
      }
    );
    await until(() => view.all("List.Dropdown.Item", { title: "Renamed" }).length === 1);

    const create = await view.open("Create Chat");
    await create.run(
      "onSubmit",
      "Action.SubmitForm",
      {},
      {
        chatName: "Second",
        preset: "",
        provider: settings.one("Form.Dropdown", { id: "provider" }).props.defaultValue,
        webSearch: "off",
        creativity: "0.7",
        systemPrompt: "",
      }
    );
    await until(() => view.all("List.EmptyView").length === 1);

    const importer = await view.open("Import Chat");
    const exported = { name: "Imported", messages: [{ first: { content: "q" }, second: { content: "a" } }] };
    await importer.run("onSubmit", "Action.SubmitForm", {}, { data: JSON.stringify(exported) });
    await until(() => items()[0]?.props.title === "q");
  });

  test("search finds a message and opens its chat", async () => {
    const search = await view.open("Search in Chats");
    await search.run("onSearchTextChange", "List", {}, "again");
    await until(() => search.all("List.Item").length > 0);
    await search.run("onAction", "Action", { title: "Open Chat" });
    await until(() => items()[0]?.props.title === "again");
  });

  test("duplicating and deleting chats", async () => {
    const chats = () => view.all("List.Dropdown.Item").length;
    const count = chats();
    await action("Duplicate Chat");
    await until(() => chats() === count + 1);
    await action("Delete Chat");
    await until(() => chats() === count);
    await action("Delete All Chats");
    await until(() => chats() === 1);
    await view.unmount();
  });
});

describe("AI commands", () => {
  const detail = (view) => view.one("Detail").props.markdown;
  const submit = async (view, values) => await view.run("onSubmit", "Action.SubmitForm", {}, values);

  test("a command with a query runs at once and can be copied", async () => {
    const view = await render(m.AskAI, { arguments: { query: "hi" } });
    await until(() => detail(view) === "Hello `there`");
    assert.equal(view.one("Action.CopyToClipboard").props.content, "Hello `there`");

    await view.run("onAction", "Action", { title: "Resend Message" });
    await until(() => server.requests.length === 2);
  });

  test("a form's input is sent once, not duplicated", async () => {
    const view = await render(m.Summarize, { arguments: {} });
    await until(() => view.all("Form.TextArea").length === 1);
    const prefilled = view.one("Form.TextArea").props.value;
    assert.equal(prefilled, "Summarize the given content.\n\n");

    await submit(view, { query: `${prefilled}my text`, files: [] });
    await until(() => detail(view) === "Hello `there`");
    assert.equal(sentContent(), "Summarize the given content.\n\nmy text");
  });

  test("plain text commands paste the text, not its code block", async () => {
    state.selectedText = "some text";
    const view = await render(m.Format, { arguments: {} });
    await until(() => view.all("Action.Paste").length === 1);
    assert.equal(view.one("Action.CopyToClipboard").props.shortcut, "Copy");
    await until(() => /^```\nHello/.test(detail(view)));
    assert.equal(view.one("Action.Paste").props.content, "Hello `there`");
  });

  test("translate asks for a language first", async () => {
    state.selectedText = "bonjour";
    const view = await render(m.Translate, { arguments: {} });
    await until(() => view.all("Form.Dropdown", { id: "language" }).length === 1);
    await submit(view, { query: "bonjour", language: "German", files: [] });
    await until(() => detail(view) === "Hello `there`");
    assert.match(sentContent(), /^Translate the following text to German[\s\S]*bonjour$/);
  });

  test("a custom command can be created and run", async () => {
    const view = await render(m.CustomAICommands);
    await until(() => view.all("Action.Push", { title: "Create Command" }).length === 1);
    const form = await view.open("Create Command");
    await submit(form, {
      name: "Shout",
      prompt: "Shout: {input|uppercase}",
      shortcut: "",
      model: "",
      webSearch: false,
      allowUploadFiles: false,
      useSelected: true,
      forceShowForm: false,
    });
    await until(() => view.all("List.Item", { title: "Shout" }).length === 1);

    state.selectedText = "quietly";
    const run = await view.open("Run Command");
    await until(() => run.all("Detail").length === 1 && detail(run) === "Hello `there`");
    assert.equal(sentContent(), "Shout: QUIETLY");
  });
});

test("images can be generated, regenerated and deleted", async () => {
  const view = await render(m.GenImage);
  await until(() => view.all("List.EmptyView").length === 1);
  await view.run("onSearchTextChange", "List", {}, "a cat");
  await view.run("onAction", "Action", { title: "Generate Image" });
  const image = () => view.all("List.Item.Detail")[0]?.props.markdown ?? "";
  await until(() => image().startsWith("![Image]("));

  const first = image();
  globalThis.imageFails = true;
  await view.run("onAction", "Action", { title: "Regenerate Image" });
  await until(() => view.all("List.Item").length === 2);
  assert.ok(view.all("List.Item.Detail").some((x) => x.props.markdown === first));
  globalThis.imageFails = false;

  // Remove the failed attempt (newest first), then regenerate successfully.
  await view.run("onAction", "Action", { title: "Delete Image" });
  await until(() => view.all("List.Item").length === 1);
  await view.run("onAction", "Action", { title: "Regenerate Image" });
  await until(() => view.all("List.Item").length === 1 && image().startsWith("![Image](") && image() !== first);

  const create = await view.open("Create Image Chat");
  await create.run("onSubmit", "Action.SubmitForm", {}, { chatName: "Other", shape: "square" });
  await view.run("onAction", "Action", { title: "Previous Image Chat" });
  await view.run("onAction", "Action", { title: "Delete Image" });
  await until(() => view.all("List.EmptyView").length === 1);
});

test("Raycast AI can be switched on", async () => {
  const view = await render(m.Preferences);
  await until(() => view.all("List.Item", { title: "Raycast AI" }).length === 1);
  const { target } = view
    .one("List.Item", { title: "Raycast AI" })
    .findAll((node) => node.type === "Action.Push")[0].props;

  const form = await render(target.type, target.props);
  await form.run("onSubmit", "Action.SubmitForm", {}, { enabled: true });
  assert.equal(JSON.parse(state.storage.get("customAPIs"))["raycastAI://"].provider, "RaycastAI");
});

test("every preference screen opens", async () => {
  const view = await render(m.Preferences);
  await until(() => view.all("List.Item").length > 5);

  for (const item of view.all("List.Item")) {
    const open = item.findAll((node) => node.type === "Action.Push")[0];
    const screen = await render(open.props.target.type, open.props.target.props);
    await until(() => screen.all("List").length + screen.all("Form").length > 0);

    // Open each option on the screen as well.
    for (const push of screen.all("Action.Push")) {
      const form = await render(push.props.target.type, push.props.target.props);
      await until(() => form.all("Form").length + form.all("List").length > 0);
    }
  }
});
