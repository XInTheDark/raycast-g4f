/// The chat index: `{ currentChat, chats: [{ id, name, creationDate, pinned }] }`.

import { removeChatFromList } from "../helpers/chatList.js";

export const toIndexEntry = ({ id, name, creationDate, pinned }) => ({
  id,
  name,
  creationDate,
  ...(pinned && { pinned }),
});

export const orderChats = (chats) => [...chats.filter((x) => x.pinned), ...chats.filter((x) => !x.pinned)];

export const addToIndex = (index, chat) => ({
  currentChat: chat.id,
  chats: orderChats([...index.chats, toIndexEntry(chat)]),
});

export const removeFromIndex = (index, id) => {
  const { chats, currentId } = removeChatFromList(index.chats, index.currentChat, id);
  return { currentChat: currentId, chats };
};

export const renameInIndex = (index, id, name) => ({
  ...index,
  chats: index.chats.map((x) => (x.id === id ? { ...x, name } : x)),
});

export const togglePinInIndex = (index, id) => ({
  ...index,
  chats: orderChats(index.chats.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x))),
});
