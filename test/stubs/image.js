// Replaces the image service: no network access in tests. Set `globalThis.imageFails` to fail.
export const IMAGE_SHAPES = { square: { title: "Square" } };
export const requestImage = async () => {
  if (globalThis.imageFails) throw new Error("busy");
  return { data: Buffer.from("image"), extension: "jpg" };
};
