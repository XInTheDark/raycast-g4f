import { visibleMessages } from "./model.js";

const MEMORY_OPTIONS = ["store", "db_path", "tenant_id", "user_id"];

const pickOptions = (options = {}) =>
  Object.fromEntries(
    Object.entries(options).filter(([key, value]) => MEMORY_OPTIONS.includes(key) && value !== undefined)
  );

const chatTexts = (chat) =>
  visibleMessages(chat)
    .flatMap((message) => [message.first?.content, message.second?.content])
    .filter(Boolean);

export const createLongMemoryProvider = (options = {}) => {
  const config = pickOptions(options);
  let session = null;

  const open = async () => {
    if (!session) {
      session = (async () => {
        const sdk = await import("longmemory");
        const createMemory = sdk.createMemory ?? sdk.create_memory;
        if (typeof createMemory !== "function") throw new Error("longmemory does not export createMemory");
        return await (Object.keys(config).length > 0 ? createMemory(config) : createMemory());
      })();
    }
    return await session;
  };

  const rememberChat = async (chat, { user_id = config.user_id } = {}) => {
    if (!user_id) throw new Error("LongMemory requires a user_id");
    const memory = await open();
    const results = [];
    for (const text of chatTexts(chat)) results.push(await memory.ingest({ user_id, text }));
    return results;
  };

  return {
    ingest: async ({ user_id = config.user_id, text }) => {
      if (!user_id) throw new Error("LongMemory requires a user_id");
      const memory = await open();
      return await memory.ingest({ user_id, text });
    },
    recall: async ({ text, mode = "strict" }) => {
      const memory = await open();
      return await memory.recall({ text, mode });
    },
    rememberChat,
    close: async () => {
      const pending = session;
      session = null;
      if (pending) await (await pending).close();
    },
  };
};
