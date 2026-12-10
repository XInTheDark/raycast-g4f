/// Tracks the responses being generated, so they can be stopped or superseded.

export const createRuns = (onChange) => {
  const runs = new Map(); // message id -> { chatId, controller }

  const abort = (match) => {
    for (const run of runs.values()) if (match(run)) run.controller.abort();
  };

  return {
    // Starting a run for a message replaces any earlier one.
    start: (chatId, messageId) => {
      runs.get(messageId)?.controller.abort();
      const controller = new AbortController();
      runs.set(messageId, { chatId, controller });
      onChange();
      return controller;
    },
    isLatest: (messageId, controller) => runs.get(messageId)?.controller === controller,
    finish: (messageId, controller) => {
      if (runs.get(messageId)?.controller !== controller) return;
      runs.delete(messageId);
      onChange();
    },
    isGenerating: (chatId) => [...runs.values()].some((run) => run.chatId === chatId),
    stop: (chatId) => abort((run) => run.chatId === chatId),
    stopAll: () => abort(() => true),
  };
};
