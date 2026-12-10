import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { test } from "node:test";

import { load } from "./helpers/load.js";
import { sendJSON, startServer } from "./helpers/server.js";

const m = await load(`export { default as fetch } from "#root/src/api/fetch.js";`);

test("requests go through the configured proxy", async () => {
  const target = await startServer((_, res) => sendJSON(res, 200, { ok: true }));
  const tunnels = [];
  const proxy = http.createServer();
  proxy.on("connect", (request, client) => {
    tunnels.push(request.url);
    const [host, port] = request.url.split(":");
    const upstream = net.connect(Number(port), host, () => {
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      upstream.pipe(client).pipe(upstream);
    });
  });
  await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));

  const response = await m.fetch(`${target.url}/x`, {}, { proxy: `http://127.0.0.1:${proxy.address().port}` });
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(tunnels, [new URL(target.url).host]);

  proxy.closeAllConnections();
  proxy.close();
  await target.close();
});

test("a server that never answers times out", async () => {
  const target = await startServer(() => {});
  await assert.rejects(m.fetch(target.url, {}, { timeout: 50 }), /timed out/);
  await target.close();
});
