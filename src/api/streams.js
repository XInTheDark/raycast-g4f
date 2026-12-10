/// Readers for streamed HTTP response bodies.

// Splits a byte stream into lines. A network chunk can end in the middle of a line or of a
// multi-byte character, so both are buffered until complete.
export async function* readLines(body) {
  const decoder = new TextDecoder();
  let buffer = "";

  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) yield line.replace(/\r$/, "");
  }

  buffer += decoder.decode();
  if (buffer) yield buffer.replace(/\r$/, "");
}

// Yields the JSON payload of each server-sent event. Bare JSON lines are accepted too,
// for servers that ignore `stream: true` and reply with a single object.
export async function* readSSE(body) {
  for await (const line of readLines(body)) {
    let data = null;
    if (line.startsWith("data:")) data = line.slice(5).trim();
    else if (line.startsWith("{")) data = line.trim();

    if (!data) continue;
    if (data === "[DONE]") return;

    let json;
    try {
      json = JSON.parse(data);
    } catch {
      console.log("Skipped a malformed stream line");
      continue;
    }
    yield json;
  }
}
