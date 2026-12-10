/// The fetch function used across the extension: undici with proxy, timeout and cancellation support.

import { Agent, fetch as undiciFetch, ProxyAgent } from "undici";
import { Preferences } from "./preferences.js";

const dispatchers = new Map();

// undici has time limits of its own, which have to be lifted when there should be none.
const getDispatcher = (proxy, unlimited) => {
  if (!proxy && !unlimited) return undefined;

  const key = `${proxy}|${unlimited}`;
  if (!dispatchers.has(key)) {
    const limits = unlimited ? { headersTimeout: 0, bodyTimeout: 0 } : {};
    dispatchers.set(key, proxy ? new ProxyAgent({ uri: proxy, ...limits }) : new Agent(limits));
  }
  return dispatchers.get(key);
};

/**
 * @param {string} url
 * @param {Object} options - standard fetch options, including `signal`
 * @param {Object} fetchOptions
 * @param {string} [fetchOptions.proxy] - overrides the proxy preference
 * @param {number} [fetchOptions.timeout] - ms to wait for response headers; 0 disables it.
 *   The body may stream for longer than this.
 */
export default async function fetch(url, options = {}, { proxy, timeout } = {}) {
  proxy = proxy || Preferences["proxyURL"] || null;
  timeout = timeout ?? Number(Preferences["fetchTimeout"] ?? 10000);

  const controller = new AbortController();
  const timer =
    timeout > 0 && setTimeout(() => controller.abort(new Error(`Request timed out after ${timeout / 1000}s`)), timeout);
  const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;

  if (Preferences["devMode"]) console.log(`${options.method || "GET"} ${new URL(url).origin}`);

  try {
    return await undiciFetch(url, { ...options, signal, dispatcher: getDispatcher(proxy, timeout === 0) });
  } finally {
    clearTimeout(timer);
  }
}
