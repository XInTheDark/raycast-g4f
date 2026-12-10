/// Data of the Generate Images command: pure updates, plus the image files on disk.

import fs from "node:fs/promises";
import path from "node:path";

import { removeChatFromList } from "../helpers/chatList.js";
import { getSupportPath } from "../helpers/extension_helper.js";

export const createImageChat = ({ name = "New Image Chat", shape = "square" } = {}) => ({
  id: Date.now().toString(),
  name,
  shape,
  creationDate: new Date().toISOString(),
  messages: [],
});

export const defaultImageData = () => {
  const chat = createImageChat();
  return { currentChat: chat.id, chats: [chat] };
};

export const addImageChat = (data, chat) => ({ currentChat: chat.id, chats: [...data.chats, chat] });

export const removeImageChat = (data, id) => {
  const { chats, currentId } = removeChatFromList(data.chats, data.currentChat, id);
  return chats.length > 0 ? { currentChat: currentId, chats } : defaultImageData();
};

// Apply `update` to one chat. Does nothing if the chat has since been deleted.
export const updateImageChat = (data, chatId, update) => ({
  ...data,
  chats: data.chats.map((chat) => (chat.id === chatId ? update(chat) : chat)),
});

export const addMessage = (data, chatId, message) =>
  updateImageChat(data, chatId, (chat) => ({ ...chat, messages: [message, ...chat.messages] }));

export const patchMessage = (data, chatId, messageId, patch) =>
  updateImageChat(data, chatId, (chat) => ({
    ...chat,
    messages: chat.messages.map((x) => (x.id === messageId ? { ...x, ...patch } : x)),
  }));

export const removeMessage = (data, chatId, messageId) =>
  updateImageChat(data, chatId, (chat) => ({ ...chat, messages: chat.messages.filter((x) => x.id !== messageId) }));

// Requests don't outlive the command, so anything still unfinished on load was interrupted.
export const markInterrupted = (data) => ({
  ...data,
  chats: data.chats.map((chat) => ({
    ...chat,
    messages: chat.messages.map((x) =>
      x.finished === false ? { ...x, finished: true, error: "Generation was interrupted" } : x
    ),
  })),
});

const imagesRoot = () => path.join(getSupportPath(), "g4f-image-chats");
const chatFolder = (chatId) => path.join(imagesRoot(), String(chatId));

export const saveImage = async (chatId, { data, extension }) => {
  await fs.mkdir(chatFolder(chatId), { recursive: true });
  const filePath = path.join(chatFolder(chatId), `g4f-image_${Date.now()}.${extension}`);
  await fs.writeFile(filePath, data);
  return filePath;
};

export const deleteImage = async (filePath) => {
  if (filePath) await fs.rm(filePath, { force: true });
};
export const deleteChatImages = async (chatId) => await fs.rm(chatFolder(chatId), { recursive: true, force: true });
export const deleteAllImages = async () => await fs.rm(imagesRoot(), { recursive: true, force: true });
