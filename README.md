# AI Chatbot

A general-purpose chatbot built with **Next.js (App Router)**, **React** and **Tailwind CSS v4**, powered by the Anthropic Claude API.

## Features

- Answers questions on any topic
- Claude integration via a server-side API route (`app/api/chat/route.js`)
- Streaming responses, loading indicator (typing dots), Stop button
- Conversation history: the full chat is sent on each request, so the bot remembers earlier messages
- System prompt defining behavior (see `SYSTEM_PROMPT` in the route)
- Markdown rendering (`react-markdown` + GitHub-flavored tables, code blocks, lists)
- Error handling (missing/invalid key, rate limits, network errors) with a Retry button
- API key stored in an environment variable, never exposed to the browser
- Responsive layout

## Setup

```bash
npm install
cp .env.example .env.local   # then put your real key in .env.local
npm run dev
```

Open http://localhost:3000.

## Environment variables

| Name | Required | Description |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | yes | Your Anthropic API key |
| `ANTHROPIC_MODEL` | no | Defaults to `claude-sonnet-5-5` |

`.env.local` is git-ignored. Don't commit your key.

## Structure

```
app/
  api/chat/route.js   # server route: system prompt + Claude call + streaming
  layout.jsx, page.jsx, globals.css
components/
  Chat.jsx            # chat UI, history, loading & error states
  Message.jsx         # message bubble with Markdown rendering
```
