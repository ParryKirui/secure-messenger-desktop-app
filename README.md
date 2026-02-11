# Secure Messenger Desktop — Chat List + Sync Simulator (Electron/React/TS)

This is a small **Electron + React + TypeScript** desktop app that simulates a “secure messenger” client with:
- **Local SQLite** storage (efficient queries, pagination, indexes)
- A **WebSocket sync simulator** (local server emits new messages every 1–3 seconds)
- **Connection health** (Connected / Reconnecting / Offline, heartbeat, exponential backoff)
- **UI performance** (virtualized chat list)
- **Security hygiene** (clear encryption boundary, no message bodies in logs)

> Note: This project does **not** implement real encryption. It **does** implement an explicit module boundary (`SecurityService`) showing where encryption/decryption would happen in a real system.

---

## Setup / Run

Requirements: **Node 18+**, npm.

```bash
npm install
npm run dev
```

Build:
```bash
npm run build
npm run preview
```

---

## Features Checklist (Assessment)

### A) SQLite local DB
- Schema:
  - `chats(id, title, lastMessageAt, unreadCount)`
  - `messages(id, chatId, ts, sender, body)`
- Seed:
  - 200 chats
  - 20,000 messages (distributed)
- Queries (all done in SQL, no full-table JS loads):
  - Chat list sorted by `lastMessageAt` with pagination (50)
  - Message view: last 50 messages for a chat, with “load older”
  - Search: substring search in current chat (LIMIT 50)

**Indexes**
- `idx_chats_lastMessageAt` on `chats(lastMessageAt DESC)`
- `idx_messages_chat_ts` on `messages(chatId, ts DESC)`

> Improvement with more time: Use **FTS5** (e.g., trigram tokenizer) for fast substring search at scale.

### B) WebSocket sync simulator
- A local WebSocket server emits `{ chatId, messageId, ts, sender, body }` every 1–3 seconds.
- Client receives events, writes to SQLite, updates chat `lastMessageAt` + `unreadCount`.
- UI updates near real-time via event deltas from main process.

### C) Connection health
- Connection state indicator: Connected / Reconnecting / Offline
- Heartbeat ping ~10s; if no pong, socket is terminated and reconnect begins
- Exponential backoff reconnect w/ jitter
- Button: **Simulate connection drop** (server closes sockets); client recovers

### D) UI / Performance
- Layout: Chat List (left) + Message View (right)
- Chat list is **virtualized** (react-window)
- Opening a chat marks it as read (unreadCount → 0)
- “Load older messages” button

### Security hygiene
- `SecurityService.encrypt/decrypt` boundary is used by DB read/write.
- No sensitive message bodies are logged (both main & renderer avoid logging message text).
- Renderer receives **non-sensitive deltas** (`chatId`, `messageId`, `ts`) and fetches message bodies only when needed.

**Where encryption would happen in a real system**
- Encrypt at the boundary before storing to SQLite (e.g., AES-GCM with per-chat keys).
- Decrypt only in memory in the renderer when rendering.
- Prevent leaks by:
  - redacting logs and crash dumps
  - disabling verbose devtools logging in production builds
  - avoiding sending message bodies across IPC unless necessary
  - structured logging with allowlists

---

## Architecture Overview

**Main process**
- `db/` SQLite access + schema + seed + query functions
- `ws/` WebSocket server + robust client (heartbeat + reconnect)
- `ipc.ts` IPC handlers used by the renderer

**Preload**
- Exposes a small typed API on `window.messenger`:
  - query chats/messages/search
  - mark read
  - subscribe to connection + sync events

**Renderer (React)**
- Redux Toolkit store:
  - connection slice
  - chats slice (paged, sorted)
  - messages slice (per-chat pagination + search results)

**Data flow**
WebSocket event → main client → SQLite write → event delta to renderer → Redux update → UI refresh

---

## Trade-offs / What to Improve with More Time

- Add FTS5 search for very large chats and true substring support
- Virtualize message list (currently bounded by paging; can be improved)
- Add unit tests:
  - DB pagination query
  - connection reducer/state transitions
- Add e2e smoke test (Playwright) for startup + seed + live updates

## Project Team
- Name : Isaac Kirui Parikacha
- Role: Programmer and Software Engineer
- Contact details: +254708541280
- Email address: parikachaisaackirui@gmail.com