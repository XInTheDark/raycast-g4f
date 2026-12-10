/// Request and stream formats of the Anthropic Messages API.

// `max_tokens` is mandatory, and empty messages are rejected.
export const anthropicBody = (messages) => ({
  max_tokens: 8192,
  messages: messages.filter((message) => message.content?.length > 0),
});

// Thinking is wrapped in tags so that it stays distinguishable from the answer.
export async function* anthropicChunks(events) {
  let thinking = false;

  for await (const event of events) {
    if (event.type === "error") throw new Error(event.error?.message || "Anthropic API error");

    // Streaming sends `delta`; a non-streamed reply sends a list of content blocks.
    const blocks = event.delta ? [event.delta] : event.content ?? [];
    for (const block of blocks) {
      if (block.thinking) {
        yield thinking ? block.thinking : `<thinking>\n${block.thinking}`;
        thinking = true;
      }
      if (block.text) {
        yield thinking ? `\n</thinking>\n\n${block.text}` : block.text;
        thinking = false;
      }
    }
  }
}
