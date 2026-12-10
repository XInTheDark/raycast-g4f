/// Operations on a list of chats (each with an `id`) of which one is current.

// Removes a chat. If it was current, its neighbour becomes current.
export const removeChatFromList = (chats, currentId, id) => {
  const index = chats.findIndex((chat) => chat.id === id);
  if (index === -1) return { chats, currentId };

  const remaining = chats.filter((chat) => chat.id !== id);
  if (id !== currentId) return { chats: remaining, currentId };
  return { chats: remaining, currentId: remaining[Math.min(index, remaining.length - 1)]?.id };
};

// The id of the chat `offset` places away from the current one, or null at either end.
export const adjacentChatId = (chats, currentId, offset) => {
  const index = chats.findIndex((chat) => chat.id === currentId);
  return index === -1 ? null : chats[index + offset]?.id ?? null;
};
