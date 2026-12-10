// Replaces the image service: no network access in tests.
export const IMAGE_SHAPES = { square: { title: "Square" } };
export const requestImage = async () => ({ data: Buffer.from("image"), extension: "jpg" });
