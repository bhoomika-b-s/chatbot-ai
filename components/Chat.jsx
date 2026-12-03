"use client";

import { useEffect, useRef, useState } from "react";
import Message from "./Message";

const SUGGESTIONS = [
  "Explain how neural networks learn",
  "Give me a 3-day itinerary for Kyoto",
  "Write a Python function to reverse a linked list",
  "Compare REST and GraphQL in a table",
];

export default function Chat() {
  // Conversation history lives in state and is sent with every request,
  // so the model remembers earlier messages in the current chat.
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [input]);

  async function send(text, baseMessages = messages) {
    const content = text.trim();
    if (!content || loading) return;

    const history = [...baseMessages, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.filter((m) => !m.error),
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        let msg = "Something went wrong. Please try again.";
        try {
          msg = (await res.json()).error || msg;
        } catch {}
        throw new Error(msg);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: acc };
          return next;
        });
      }
      if (!acc.trim()) throw new Error("The model returned an empty response.");
    } catch (err) {
      if (err.name === "AbortError") {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          return last?.role === "assistant" && !last.content ? prev.slice(0, -1) : prev;
        });
      } else {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: err.message || "Network error. Please try again.",
            error: true,
          };
          return next;
        });
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function retry() {
    // Drop the failed assistant message and the user message before it, resend.
    const failedIdx = messages.length - 1;
    const userMsg = messages[failedIdx - 1];
    if (!userMsg) return;
    send(userMsg.content, messages.slice(0, failedIdx - 1));
  }

  function onKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  const last = messages[messages.length - 1];
  const showRetry = !loading && last?.error;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-3xl flex-col">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
            AI
          </div>
          <h1 className="text-base font-semibold">AI Chatbot</h1>
        </div>
        <button
          onClick={() => {
            abortRef.current?.abort();
            setMessages([]);
          }}
          disabled={!messages.length}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"
        >
          New chat
        </button>
      </header>

      <main className="flex-1 space-y-4 overflow-y-auto px-4 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <h2 className="text-2xl font-semibold">How can I help you today?</h2>
            <p className="mt-2 text-sm text-slate-500">Ask me anything, on any topic.</p>
            <div className="mt-6 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-slate-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <Message
              key={i}
              role={m.role}
              content={m.content}
              error={m.error}
              streaming={loading && i === messages.length - 1 && !!m.content}
            />
          ))
        )}
        {showRetry && (
          <div className="flex justify-start">
            <button
              onClick={retry}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-indigo-600 hover:bg-indigo-50"
            >
              Retry
            </button>
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      <footer className="border-t border-slate-200 bg-white p-3 sm:p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Type your message... (Shift+Enter for a new line)"
            className="max-h-40 flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
          {loading ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="rounded-xl bg-slate-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              Send
            </button>
          )}
        </form>
      </footer>
    </div>
  );
}
