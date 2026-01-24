# OpenAI / LLM Boundary & Migration Plan

## Decision (source of truth)

**LLM orchestration lives in the TanStack Start backend** (server routes under `src/routes/api/*`).

**Convex is responsible only for data access + domain operations** (queries/mutations/actions that read/write Convex tables).

This keeps:
- OpenAI keys and prompt logic in one place (server-side, behind auth + rate limits)
- Convex focused on the database + durable state (messages, threads, briefs, artifacts, runs)
- Clear separation between “compute/orchestration” and “data”

---

## Current state (what exists today)

There are **two** OpenAI call sites:

1) **TanStack Start server route** (already implemented, streaming):
- `src/routes/api/chat.ts` (`POST /api/chat`)

2) **Convex HTTP endpoint** (duplicate, non-streaming, public-facing):
- `convex/chatHttp.ts` + `convex/http.ts` (`POST /chat` via Convex HTTP router)

The UI currently calls the Convex endpoint directly:
- `src/routes/index.tsx` calls `fetch(${convexSiteBaseUrl}/chat, ...)`

---

## Target architecture

### TanStack Start (LLM boundary)

- Owns:
  - Prompt construction + tool schema definitions
  - OpenAI network calls (including streaming)
  - Request authentication/authorization (BetterAuth session)
  - Abuse controls (rate limiting, timeouts, input size limits)
  - Mapping model tool calls into “intent” that is persisted via Convex mutations

- Does not own:
  - Durable storage of messages, briefs, artifacts, runs (that stays in Convex)

### Convex (data boundary)

- Owns:
  - Queries + mutations for:
    - `contexts`, `threads`, `messages`
    - `contextBriefs`
    - `artifacts`, `artifactVersions`, `runs`
  - Validation and ownership checks (user-scoped access)

- Does not own:
  - OpenAI/LLM provider calls
  - Prompt logic and tool definitions
  - Streaming responses to the UI

---

## Migration steps (incremental)

### Phase 0 — Freeze the boundary (documentation)

- [ ] Keep this file as the migration “contract”.
- [ ] Update `AGENTS.md` to codify the boundary (done in same change set).

### Phase 1 — Switch the UI to the TanStack Start endpoint

- [ ] Update `src/routes/index.tsx` to call `POST /api/chat` instead of `POST ${convexSiteBaseUrl}/chat`.
  - The `POST /api/chat` route already exists and supports streaming.
  - Keep the request/response shape consistent with what the UI expects:
    - The current UI expects `{ reply, toolCalls }` (non-streaming).
    - Options:
      - A) Change UI to consume the stream protocol from `/api/chat` (recommended).
      - B) Temporarily add a non-streaming mode to `/api/chat` to match `{ reply, toolCalls }`.

Recommended approach:
- Prefer **A (streaming)** since the server route already emits deltas and tool-call events.
- Update the UI to render:
  - `delta` events as the assistant is typing
  - `tool_call` events for “update_context_brief” / “update_canonical_message”
  - `done` event to persist the final assistant message to Convex

### Phase 2 — Centralize tool handling on the server (optional but clean)

Right now the UI applies tool calls client-side in `applyToolCalls(...)`:
- `update_context_brief` → `api.contextBriefs.upsertDraft`
- `update_canonical_message` → `api.artifacts.upsertByPath`

Two valid end-states:

- **Option 1 (preferred): server applies tool calls**
  - `/api/chat` parses tool calls and writes via Convex mutations server-side
  - UI only displays progress and re-fetches updated state
  - Benefit: fewer race conditions, less client logic, easier to secure

- **Option 2: client keeps applying tool calls**
  - `/api/chat` remains “stateless orchestrator”
  - UI applies tool calls via existing Convex mutations
  - Benefit: simplest incremental change set

Choose one and stick to it. For MVP, Option 2 is acceptable; for production, Option 1 is usually cleaner.

### Phase 3 — Remove the duplicate Convex OpenAI endpoint

- [ ] Delete (or archive) `convex/chatHttp.ts`
- [ ] Remove the `/chat` routes from `convex/http.ts`
- [ ] Remove any Convex environment variables for OpenAI (leave OpenAI env vars only in the TanStack server runtime)
- [ ] Grep for references to `${baseUrl}/chat` and remove any remaining callers

### Phase 4 — Harden the TanStack Start endpoint

- [ ] Ensure BetterAuth session is required for `POST /api/chat`
- [ ] Add rate limiting (per-user and/or per-IP)
- [ ] Add input limits (message size, history size, max tokens by policy)
- [ ] Normalize error responses (no leaking provider details to the client)
- [ ] Ensure OpenAI requests have explicit timeouts and abort handling

---

## “Definition of Done”

- [ ] No OpenAI calls in `convex/**`
- [ ] Only one OpenAI call path: `src/routes/api/**`
- [ ] UI uses `/api/chat`
- [ ] Tool calls and assistant messages are persisted to Convex (either server-side or client-side, but consistently)
- [ ] `AGENTS.md` documents this boundary and links here

