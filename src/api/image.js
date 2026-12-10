/// Image generation through the keyless endpoint of https://pollinations.ai

import { setTimeout as sleep } from "node:timers/promises";

import fetch from "./fetch.js";
import { httpError } from "./http_error.js";

// The anonymous service limits images to about 590k pixels, so the shapes all use that budget.
// It also allows only one image every 45 seconds per IP; that error is shown to the user.
export const IMAGE_SHAPES = {
  square: { title: "Square", width: 768, height: 768 },
  landscape: { title: "Landscape", width: 886, height: 665 },
  portrait: { title: "Portrait", width: 665, height: 886 },
};

export const requestImage = async (prompt, shape, { signal } = {}) => {
  const { width, height } = IMAGE_SHAPES[shape] ?? IMAGE_SHAPES.square;
  const seed = Math.floor(Math.random() * 1e9);
  const params = new URLSearchParams({ width, height, seed, model: "sana", nologo: "true" });
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params}`;

  const send = () => fetch(url, { signal }, { timeout: 180 * 1000 });
  let response = await send();
  // The anonymous service answers 503 when busy and asks for a retry after 10 seconds.
  if (response.status === 503) {
    await sleep(10 * 1000, undefined, { signal });
    response = await send();
  }
  if (!response.ok) throw await httpError(response);

  const type = response.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) throw new Error("The server did not return an image");
  return { data: Buffer.from(await response.arrayBuffer()), extension: type.includes("png") ? "png" : "jpg" };
};
