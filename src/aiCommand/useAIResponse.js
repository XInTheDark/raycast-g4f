import { showToast, Toast } from "@raycast/api";
import { useRef, useState } from "react";

import { init } from "../api/init.js";
import * as providers from "../api/providers.js";
import { Preferences } from "../api/preferences.js";
import { generateResponse } from "../api/response.js";
import { getFormattedWebResult, web_search_mode } from "../api/tools/web.jsx";
import { Message } from "../classes/message.js";
import { responseStats } from "../helpers/stats.js";
import throttle, { AIChatDelayFunction } from "../helpers/throttle.js";
import { autoCheckForUpdates } from "../helpers/update.jsx";
import { resolveProvider } from "./prompt.js";

// Search results to append to the prompt, unless the model searches by itself.
const searchContext = async (prompt, info, webSearchMode) => {
  if (providers.has_native_web_search(info.provider)) return "";
  const wanted = webSearchMode === "always" || (webSearchMode === "auto" && web_search_mode("gpt", info.provider));
  return wanted ? await getFormattedWebResult(prompt) : "";
};

const streamAnswer = async ({ info, content, files, webSearchMode, signal, onText }) => {
  const messages = [new Message({ role: "user", content, files })];
  // For models that search by themselves. A command's "auto" means: do as the preference says.
  const options = { webSearch: webSearchMode === "auto" ? Preferences["webSearch"] : webSearchMode };
  let text = "";
  for await (const chunk of generateResponse(info, messages, options, { signal })) onText((text += chunk));
  return text;
};

/**
 * The state of one AI command's response.
 * `run` takes `{ prompt, files, webContext }`; `prompt` may be an async function that builds it.
 * Passing back the returned `request` regenerates the response without searching again.
 */
export const useAIResponse = ({ commandId = "", allowedProviders = null, webSearchMode = "off" } = {}) => {
  const [state, setState] = useState({ response: "", error: null, isLoading: false, request: null });
  const latest = useRef(null);

  const run = async ({ prompt, files = [], webContext }) => {
    latest.current?.abort();
    const controller = (latest.current = new AbortController());
    const set = (changes) => latest.current === controller && setState((current) => ({ ...current, ...changes }));
    set({ response: "", error: null, isLoading: true });

    try {
      await init();
      const { key, info } = resolveProvider(commandId, allowedProviders);
      const text = typeof prompt === "function" ? await prompt() : prompt;
      webContext ??= await searchContext(text, info, webSearchMode);
      set({ request: { prompt: text, files, webContext, provider: key } });

      const toast = await showToast({ style: Toast.Style.Animated, title: "Response loading" });
      const start = Date.now();
      const update = throttle(
        (response) => {
          set({ response });
          toast.message = responseStats(response, start).message;
        },
        { delay: 30, delayFunction: AIChatDelayFunction() }
      );
      const response = await streamAnswer({
        info,
        content: text + webContext,
        files,
        webSearchMode,
        signal: controller.signal,
        onText: update,
      });
      update.flush();
      set({ response, isLoading: false });

      if (latest.current !== controller) return;
      await showToast(Toast.Style.Success, "Response finished", responseStats(response, start).message);
      await autoCheckForUpdates();
    } catch (e) {
      console.log(e);
      set({ error: e.message, isLoading: false });
      if (latest.current === controller) await showToast(Toast.Style.Failure, "Response failed", e.message);
    }
  };

  const stop = () => {
    latest.current?.abort();
    setState((current) => ({ ...current, isLoading: false }));
  };

  return { ...state, run, stop };
};
