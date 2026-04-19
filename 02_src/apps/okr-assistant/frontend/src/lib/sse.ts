import type { SseEvent } from "@/types";

/**
 * Parse an SSE stream from a fetch Response into a stream of typed events.
 *
 * Backend emits `data: <json>\n\n` frames where <json> matches SseEvent.
 * We additionally accept `data: [DONE]` as a terminator for safety.
 *
 * The generator completes naturally when the underlying stream closes, or
 * stops when the `signal` is aborted (we release the reader lock in `finally`).
 */
export async function* parseSSEStream(
  response: Response,
  signal?: AbortSignal,
): AsyncGenerator<SseEvent, void, void> {
  if (!response.body) {
    throw new Error("Response has no body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const onAbort = () => {
    // Best-effort cancel; errors are swallowed (reader may already be closed).
    reader.cancel().catch(() => {});
  };
  if (signal) {
    if (signal.aborted) {
      reader.cancel().catch(() => {});
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        // Flush any trailing data in buffer (rare — well-formed SSE ends on \n\n).
        if (buffer.startsWith("data: ")) {
          const payload = buffer.slice(6).trim();
          const event = tryParseEvent(payload);
          if (event) yield event;
        }
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      // SSE frames are separated by blank line. Split on \n and process
      // each `data: ...` line independently; the spec allows multi-line
      // data fields but our backend emits one data line per event.
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.replace(/\r$/, "");
        if (!line) continue; // event separator / keep-alive blank
        if (line.startsWith(":")) continue; // SSE comment / heartbeat
        if (!line.startsWith("data: ")) continue;

        const payload = line.slice(6);
        if (payload === "[DONE]") return;
        const event = tryParseEvent(payload);
        if (event) yield event;
      }
    }
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
    try {
      reader.releaseLock();
    } catch {
      // reader may already be released / cancelled
    }
  }
}

function tryParseEvent(payload: string): SseEvent | null {
  try {
    return JSON.parse(payload) as SseEvent;
  } catch (err) {
    // Malformed chunk — log and skip.
    console.warn("SSE parse failed:", err, payload);
    return null;
  }
}
