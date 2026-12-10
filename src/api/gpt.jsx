import { popToRoot, showToast, Toast } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

import { InputForm } from "../aiCommand/InputForm.jsx";
import { applyDefaultLanguage, buildPrimaryQuery, canRunImmediately } from "../aiCommand/prompt.js";
import { ResponseView } from "../aiCommand/ResponseView.jsx";
import { useAIResponse } from "../aiCommand/useAIResponse.js";
import { getSelectedText } from "../helpers/accessibility.jsx";
import { init } from "./init.js";

const readSelection = async () => {
  try {
    const selected = await getSelectedText();
    return selected?.trim() ? selected : null;
  } catch (e) {
    console.log(e);
    return null;
  }
};

// The component behind every AI command. The parameters:
// - props: the command's launch props; the query comes from `arguments.query` or the fallback text.
// - commandId: used to look up the model configured for the command.
// - context: instructions put before the input, e.g. "Summarize the given content."
// - allowPaste: make "Paste" the primary action.
// - useSelected: use the selected text as input.
// - requireQuery: the selected text is not enough; a query is needed too.
// - showFormText: title of the input field. Without it, a command that lacks input just fails.
// - forceShowForm: always show the form, filled with the input found so far.
// - otherReactComponents: extra form fields; their values are passed to processPrompt.
// - processPrompt: builds the prompt from { context, query, selected, values }.
// - allowUploadFiles / defaultFiles: files the user can add, and files always included.
// - useDefaultLanguage: ask for an answer in the default language.
// - webSearchMode: "always", "auto" (follow the preference) or "off".
// - displayPlainText: show the response without markdown formatting.
// - allowedProviders: provider strings the command is restricted to.
export default (props, params = {}) => {
  const {
    context,
    allowPaste = false,
    useSelected = false,
    showFormText = "",
    otherReactComponents = [],
    processPrompt = null,
    allowUploadFiles = false,
    defaultFiles = [],
    useDefaultLanguage = false,
    displayPlainText = false,
  } = params;
  const argQuery = props.arguments?.query || props.fallbackText || "";

  const ai = useAIResponse(params);
  const [page, setPage] = useState("response");
  const [input, setInput] = useState({ message: "", files: [] });
  const selected = useRef(null);
  const started = useRef(false);

  const send = async (query, { values = {}, files = [] } = {}) => {
    const prompt = async () => {
      const text = processPrompt ? await processPrompt({ context, query, selected: selected.current, values }) : query;
      return useDefaultLanguage ? applyDefaultLanguage(text) : text;
    };
    setPage("response");
    await ai.run({ prompt, files: [...defaultFiles, ...files] });
  };

  const start = async () => {
    await init();
    if (useSelected) selected.current = await readSelection();
    const primary = buildPrimaryQuery({ context, selected: selected.current, argQuery });

    if (canRunImmediately({ ...params, selected: selected.current, argQuery })) return await send(primary);
    if (showFormText) {
      setInput((previous) => ({ ...previous, message: primary ? `${primary}\n\n` : "" }));
      return setPage("form");
    }
    await popToRoot();
    await showToast(Toast.Style.Failure, useSelected ? "Could not get selected text" : "No query provided");
  };

  useEffect(() => {
    // Effects can run twice; the command must only start once.
    if (started.current) return;
    started.current = true;
    start().catch(async (e) => {
      console.log(e);
      await showToast(Toast.Style.Failure, "Could not run the command", e.message);
    });
  }, []);

  if (page === "response") return <ResponseView ai={ai} allowPaste={allowPaste} plainText={displayPlainText} />;

  // The form already contains the primary input, so only what is in it gets sent.
  const submit = async (values) => await send(values.query.trim(), { values, files: values.files ?? [] });
  return (
    <InputForm {...{ input, setInput, allowUploadFiles }} title={showFormText} onSubmit={submit}>
      {otherReactComponents}
    </InputForm>
  );
};
