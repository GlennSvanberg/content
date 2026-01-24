## Steps (where to start)

This project is large, so the goal is to build the **smallest end-to-end vertical slice** that proves the core loop from `docs/initial_plan.md`:

- **Chat Mode -> (freeze) Context Brief -> Build Mode -> Review/iterate -> Distribute**

Keep the MVP selfish (one user) and the architecture generous (paths + versions + runs) so you can expand later without rewrites.

---

## 1) Pick the first "vertical slice" (MVP scope) - DONE

Define MVP as: **one authenticated user can create a thread, produce one artifact from a frozen context brief, and view it**.

Start with **one artifact type only**:

- **Decision (MVP)**: **Canonical message**
  - Output is a single markdown "message" artifact.
  - Viewing is straightforward (render markdown).
  - Distribution variants can come later.
- **Long-term**: **Web presentation**
  - Output is a markdown slide deck (slides separated by `---`, stable slide IDs).
  - Requires a viewer/runtime (navigation, deep links, notes toggle).

This keeps the MVP small while preserving the end-state architecture.

---

## 2) Build the data spine first (Convex "DB as filesystem", user-scoped) - NEXT

Before polishing UI, establish the minimal storage model and invariants (because everything depends on it).

### Minimal entities (MVP)

- `users` - the authenticated user identity (auth later; MVP is single-user)
- `contexts` - top-level container for "one idea I'm building content for"
- `threads` - conversation history container
- `contextBriefs` - evolving during Chat Mode; can be frozen
- `artifacts` - "files" identified by `path` and **`type`**
- `artifactVersions` - immutable versions of artifact content
- `runs` - each Build Mode execution (inputs, outputs, status)
- `comments` - feedback linked to an artifact/version (defer to Step 6)

### Scope + isolation rules (your decision)

- **Everything is user-scoped**: add user scoping after auth; MVP is single-user.
- **Everything is context-scoped**: `threads`, `contextBriefs`, `artifacts`, etc. belong to exactly one `context`.
- **Default isolation**: one context's content is independent from all other contexts.
- **Future (not MVP)**: cross-context referencing via tools (knowledge transfer) can be added later, but should be explicit and controlled.

### Non-negotiable decisions to lock early

- **Path conventions**
  - Pick stable `path` strings (filesystem-like) for all artifacts.
  - Ensure paths are unique and predictable (future Git sync depends on this).
- **Versioning behavior**
  - MVP can allow overwrite, but still record versions so you can iterate safely.
- **"Latest pointer"**
  - Artifacts should have a notion of "latest version" for easy viewing.

---

## 3) Implement Chat Mode (Context Builder) first - DONE

In Chat Mode, **conversation comes before writing**.

### Done condition for Chat Mode (MVP)

- User can create/select a `thread`
- User can write/adjust a living `contextBrief`
- The system can produce a **frozen snapshot** of the context brief to be used as Build Mode input

### Key rule (from the plan)

- Do not generate artifacts in Chat Mode. The output is the **Context Brief**.

---

## 4) Implement Build Mode (Controlled Generator) - DONE

Build Mode takes the frozen brief and produces one or more artifacts via controlled generation.

### Minimal Build Mode contract (MVP)

**Input**
- Frozen context brief snapshot
- Artifact request: `{ type, path }`

**Output**
- Creates/updates `artifacts` record (by `path`)
- Appends a new `artifactVersions` record (immutable)
- Records a `run` capturing: input pointers, produced version IDs, timestamps, status/errors

### Critical constraint (presentation runtime)

If the artifact is a presentation: **runtime JS is fixed**; AI generates only **content** (markdown).

---

## 5) Add the first viewer (end-to-end proof) - DONE

Pick the simplest viewer for the first artifact type you chose:

- **Canonical message viewer**
  - Render artifact markdown from "latest version".
- **Presentation viewer**
  - Route like `/p/:slug`
  - Fetch markdown from Convex
  - Render slides split by `---`
  - Preserve stable slide IDs for targeted edits

This step is what turns "we can store it" into "the product exists."

---

## 6) Add the review loop (iteration without fear) - NEXT

Once you can build and view an artifact, add a minimal review loop:

- User can attach **comments** to an artifact/version
- A new Build Mode run can produce a **new version** incorporating the feedback
- Viewer can switch between latest and older versions (even a simple dropdown is fine)

---

## 7) Add distribution (variants derived from canonical source)

Only after the core loop is reliable:

- One **canonical message** is approved
- Generate channel-specific variants (Teams/Slack/blog/email/presentation)
- Keep variants linked to the canonical source to prevent drift

---

## Suggested milestone checkpoints

Use these as "done gates" so the project stays tractable.

- **Milestone A**: Auth + create/select **context** + create/select thread + save/edit Context Brief
- **Milestone B**: Build Mode creates an artifact + version + run record
- **Milestone C**: Viewer works end-to-end (content loaded dynamically from Convex)
- **Milestone D**: Review loop (comments -> regenerate -> new version)
- **Milestone E**: Distribution variants (derived from canonical source)

---

## The single most important scoping decision right now

Decide the **first artifact type** you'll support in MVP:

- **Canonical message** (chosen for MVP)
- Presentation (long-term)

Everything else (UI polish, multi-agent, Git export, strict versioning) comes after the first end-to-end loop works.







