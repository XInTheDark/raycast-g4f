/// The state of the AI Chat command. It is the only place chats are changed, so that every change
/// is applied to the latest data of the right chat, whichever chat is on screen.

import { adjacentChatId } from "../helpers/chatList.js";
import { Preferences } from "../api/preferences.js";
import { isRetiredProvider, renameProvider } from "../api/data/retired_providers.js";
import * as providers from "../api/providers.js";
import * as chatIndex from "./chatIndex.js";
import { createChat, markInterrupted, withUniqueIds } from "./model.js";
import { createRuns } from "./runs.js";

const replaceRetiredProvider = (chat) => {
  const provider = renameProvider(chat.provider);
  if (!isRetiredProvider(provider) || Preferences["hideDefaultProviders"]) return { ...chat, provider };
  return { ...chat, provider: providers.get_provider_string(provider) };
};

export const createChatStore = (repository, memory = null) => {
  let state = { index: null, chat: null };
  const chats = new Map(); // chats loaded in this session
  const listeners = new Set();

  const emit = (changes = {}) => {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  };
  const runs = createRuns(() => emit());

  const setIndex = (index) => {
    emit({ index });
    return repository.saveIndex(index);
  };

  const loadChat = async (id) => {
    if (chats.has(id)) return chats.get(id);

    const stored = await repository.loadChat(id);
    // Another caller may have loaded it while we were reading.
    if (chats.has(id)) return chats.get(id);

    const entry = state.index.chats.find((x) => x.id === id);
    const chat = stored
      ? replaceRetiredProvider(markInterrupted(withUniqueIds(stored)))
      : { ...createChat({ name: entry?.name }), id };
    chats.set(id, chat);
    return chat;
  };

  const select = async (id) => {
    if (id !== state.index.currentChat) await setIndex({ ...state.index, currentChat: id });
    if (state.chat?.id === id) return;

    emit({ chat: chats.get(id) ?? null });
    const chat = await loadChat(id);
    // Ignore the result if another chat was selected while loading.
    if (state.index.currentChat === id) emit({ chat });
  };

  const addChat = async (chat) => {
    while (state.index.chats.some((x) => x.id === chat.id)) chat = { ...chat, id: `${Number(chat.id) + 1}` };
    chats.set(chat.id, chat);
    repository.save(chat);
    const index = chatIndex.addToIndex(state.index, chat);
    emit({ index, chat });
    await repository.saveIndex(index);
    await repository.flush(chat.id);
  };

  // Returns false if the chat no longer exists.
  const updateChat = (id, change) => {
    const chat = chats.get(id);
    if (!chat) return false;

    const next = change(chat);
    chats.set(id, next);
    repository.save(next);
    if (next.name !== chat.name) setIndex(chatIndex.renameInIndex(state.index, id, next.name));
    emit(state.chat?.id === id ? { chat: next } : {});
    return true;
  };

  const removeChats = async (ids) => {
    for (const id of ids) {
      runs.stop(id);
      chats.delete(id);
    }
    for (const id of ids) await repository.deleteChat(id);

    const index = ids.reduce(chatIndex.removeFromIndex, state.index);
    await setIndex(index);
    if (index.chats.length === 0) await addChat(createChat());
    else await select(index.currentChat);
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    getChat: (id) => chats.get(id),
    loadChat,
    runs,

    load: async () => {
      const { index, rebuilt } = await repository.loadIndex();
      emit({ index });
      if (index.chats.length === 0) await addChat(createChat());
      else await select(index.chats.some((x) => x.id === index.currentChat) ? index.currentChat : index.chats[0].id);
      return { rebuilt };
    },
    select,
    selectAdjacent: async (offset) => {
      const id = adjacentChatId(state.index.chats, state.index.currentChat, offset);
      if (id) await select(id);
      return !!id;
    },
    addChat,
    updateChat,
    removeChats,
    clearAll: async () => {
      runs.stopAll();
      chats.clear();
      await repository.deleteAll(state.index.chats.map((x) => x.id));
      emit({ index: { currentChat: null, chats: [] }, chat: null });
      await addChat(createChat());
    },
    togglePin: async (id) => await setIndex(chatIndex.togglePinInIndex(state.index, id)),
    flush: async (id) => await repository.flush(id),
    remember: async (id, options) => {
      if (!memory) return null;
      const chat = chats.get(id);
      return chat ? await memory.rememberChat(chat, options) : null;
    },
    recall: async (query) => (memory ? await memory.recall(query) : null),
    closeMemory: async () => {
      if (memory) await memory.close();
    },
  };
};
