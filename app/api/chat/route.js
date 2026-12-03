// Server-side route: the API key never reaches the browser.

export const runtime = "nodejs";

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const MAX_MESSAGES = 40; // cap history sent per request

const SYSTEM_PROMPT = `You are a friendly, knowledgeable general-purpose AI assistant.
- Answer questions on any topic clearly, accurately and concisely.
- Format responses in Markdown: use headings, lists, tables and fenced code blocks (with a language tag) where they help.
- If you are unsure or don't know something, say so instead of guessing.
- Ask a short clarifying question when a request is ambiguous.
- Decline requests that are harmful or unsafe, politely and briefly.
- Remember the earlier messages in this conversation and use them as context.`;

function jsonError(message, status) {
  return Response.json({ error: message }, { status });
}

export async function POST(req) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return jsonError(
      "Server is missing ANTHROPIC_API_KEY. Add it to .env.local and restart the dev server.",
      500
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const cleaned = messages
    .filter(
      (m) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim()
    )
    .map((m) => ({ role: m.role, content: m.content }))
    .slice(-MAX_MESSAGES);

  if (!cleaned.length || cleaned[0].role !== "user") {
    // History must start with a user turn.
    while (cleaned.length && cleaned[0].role !== "user") cleaned.shift();
  }
  if (!cleaned.length) return jsonError("No messages provided.", 400);

  let upstream;
  try {
    upstream = await fetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2048,
        system: SYSTEM_PROMPT,
        messages: cleaned,
        stream: true,
      }),
    });
  } catch {
    return jsonError("Could not reach the AI service. Check your connection.", 502);
  }

  if (!upstream.ok || !upstream.body) {
    let detail = "";
    try {
      const data = await upstream.json();
      detail = data?.error?.message || "";
    } catch {}
    const friendly =
      upstream.status === 401
        ? "Invalid API key."
        : upstream.status === 429
        ? "Rate limit reached. Please wait a moment and try again."
        : upstream.status >= 500
        ? "The AI service is having trouble. Please try again."
        : detail || "The request failed.";
    return jsonError(friendly, upstream.status === 401 ? 500 : upstream.status);
  }

  // Convert Anthropic SSE into a plain text stream of deltas.
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (!data) continue;
            try {
              const evt = JSON.parse(data);
              if (evt.type === "content_block_delta" && evt.delta?.type === "text_delta") {
                controller.enqueue(encoder.encode(evt.delta.text));
              } else if (evt.type === "error") {
                controller.error(new Error(evt.error?.message || "Stream error"));
                return;
              }
            } catch {
              // ignore partial/non-JSON lines
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
