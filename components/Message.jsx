"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function Message({ role, content, error, streaming }) {
  const isUser = role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm sm:max-w-[75%] ${
          isUser
            ? "rounded-br-sm bg-indigo-600 text-white"
            : error
            ? "rounded-bl-sm border border-red-200 bg-red-50 text-red-700"
            : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
        }`}
      >
        {isUser || error ? (
          <p className="whitespace-pre-wrap break-words">{content}</p>
        ) : content ? (
          <div className="prose prose-sm prose-slate max-w-none break-words prose-pre:overflow-x-auto prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-table:block prose-table:overflow-x-auto">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
            {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-slate-400 align-middle" />}
          </div>
        ) : (
          <TypingDots />
        )}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-1" aria-label="Assistant is typing">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="h-2 w-2 animate-bounce rounded-full bg-slate-400"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </div>
  );
}
