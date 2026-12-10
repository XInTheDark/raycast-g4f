import { showToast, Toast } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

import { init } from "../api/init.js";
import { requestImage } from "../api/image.js";
import { Storage } from "../api/storage.js";
import * as store from "./store.js";

const STORAGE_KEY = "imageChatData";

const loadData = async () => {
  const stored = await Storage.read(STORAGE_KEY);
  if (!stored) return store.defaultImageData();
  try {
    return store.markInterrupted(JSON.parse(stored));
  } catch (e) {
    // Keep the unreadable data so that it can still be recovered by hand.
    await Storage.write(`${STORAGE_KEY}_backup`, stored);
    await showToast(Toast.Style.Failure, "Image chats could not be read", "A backup was kept");
    return store.defaultImageData();
  }
};

const generate = async (update, latest, chatId, prompt) => {
  const messageId = Date.now();
  const message = { id: messageId, prompt, answer: "", creationDate: new Date().toISOString(), finished: false };
  update((data) => store.addMessage(data, chatId, message));
  await showToast(Toast.Style.Animated, "Generating image");

  try {
    const shape = latest().chats.find((x) => x.id === chatId)?.shape;
    const filePath = await store.saveImage(chatId, await requestImage(prompt, shape));

    // The chat or the entry may have been deleted while we were waiting.
    const exists = latest().chats.some((x) => x.id === chatId && x.messages.some((y) => y.id === messageId));
    if (!exists) return await store.deleteImage(filePath);

    update((data) => store.patchMessage(data, chatId, messageId, { answer: filePath, finished: true }));
    await showToast(Toast.Style.Success, "Image generated");
    return true;
  } catch (e) {
    console.log(e);
    update((data) => store.patchMessage(data, chatId, messageId, { error: e.message, finished: true }));
    await showToast(Toast.Style.Failure, "Image generation failed", e.message);
  }
};

export const useImageChats = () => {
  const [data, setData] = useState(null);
  // The ref is the source of truth, so that long-running requests never act on stale data.
  const ref = useRef(null);

  const update = (change) => {
    ref.current = change(ref.current);
    setData(ref.current);
    Storage.write(STORAGE_KEY, JSON.stringify(ref.current));
  };

  useEffect(() => {
    (async () => {
      await init();
      const loaded = await loadData();
      update(() => loaded);
    })();
  }, []);

  return { data, update, generate: (chatId, prompt) => generate(update, () => ref.current, chatId, prompt) };
};
