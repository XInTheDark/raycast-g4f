import { BrowserExtension } from "@raycast/api";

export const getBrowserTab = async () => {
  try {
    return await BrowserExtension.getContent({ format: "markdown" });
  } catch (e) {
    console.log(e);
    throw new Error("Could not read the browser tab. Is the Raycast browser extension installed?");
  }
};
