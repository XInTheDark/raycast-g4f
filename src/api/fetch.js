/// The fetch function used across the extension: undici with proxy, timeout and cancellation support.

import { fetch as undiciFetch, ProxyAgent } from "undici";
import { Preferences } from "./preferences.js";

const proxyAgents = new Map();

const getProxyAgent = (proxy) => {
  if (!proxyAgents.has(proxy)) proxyAgents.set(proxy, new ProxyAgent(proxy));
  return proxyAgents.get(proxy);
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
    return await undiciFetch(url, { ...options, signal, ...(proxy && { dispatcher: getProxyAgent(proxy) }) });
  } finally {
    clearTimeout(timer);
  }
}
