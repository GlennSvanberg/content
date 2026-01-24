# AGENTS.md

Short instructions for AI assistants working in this repo.

## Project
- **Stack**: TanStack Start (React) + TanStack Router
- **Backend/data**: Convex
- **Auth**: BetterAuth
- **UI**: shadcn/ui components + Tailwind CSS
- **UX requirement**: Site must be **mobile + desktop friendly** (responsive).
- **OpenAI**: We use the **OpenAI Responses API**.

## Architecture boundary (important)
- **LLM orchestration lives in TanStack Start** (server routes under `src/routes/api/*`).
  - Prompting, tool schemas, streaming, provider calls, auth checks, rate limiting.
- **Convex is data-only**.
  - Queries/mutations/actions for reading/writing app state (messages, briefs, artifacts, runs).
  - **No OpenAI/LLM provider calls in `convex/**`.**

See `docs/openai-migration-plan.md`.

## Source of truth
- **What we’re building**: see `docs/initial_plan.md`

## Docs + research
- Prefer the **Context7 MCP** to fetch the latest library docs / examples (TanStack, Convex, BetterAuth, shadcn/ui, Tailwind).

## Local environment
- **Terminal**: PowerShell on Windows

## Workflow rules
- After each **bigger edit**, run the appropriate **lint checks**.
- **Do not** start the dev server or run build jobs **unless explicitly asked**.
- Ensure all interactive buttons show the pointer cursor on hover (use global CSS if needed).
