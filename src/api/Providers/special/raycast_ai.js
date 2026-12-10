import { AI } from "@raycast/api";
import { format_chat_to_prompt, messages_to_json } from "#root/src/classes/message.js";

// Models known to the installed Raycast version.
export const getRaycastAIModels = () => Object.keys(AI.Model ?? {});

// Converts Raycast's "data" event emitter into an async iterator.
async function* iterateAnswer(answer) {
  const queue = [];
  let wake = null;
  let done = false;
  let error = null;

  answer.on("data", (data) => {
    queue.push(data);
    wake?.();
  });
  answer.then(
    () => {
      done = true;
      wake?.();
    },
    (e) => {
      error = e;
      done = true;
      wake?.();
    }
  );

  while (!done || queue.length > 0) {
    if (queue.length > 0) yield queue.shift();
    else await new Promise((resolve) => (wake = resolve));
  }
  if (error) throw error;
}

export const RaycastAIProvider = {
  name: "Raycast AI",
  generate: async function* (chat, options, { signal } = {}) {
    // Raycast's creativity ranges over [0, 2].
    const creativity = options.temperature === undefined ? 1.0 : Math.min(2, options.temperature * 2);
    const prompt = format_chat_to_prompt(await messages_to_json(chat));
    const answer = AI.ask(prompt, { model: AI.Model[options.model], creativity, signal });
    yield* iterateAnswer(answer);
  },
};
