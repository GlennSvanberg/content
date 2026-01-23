import { convexQuery, useConvexMutation } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import ReactMarkdown from 'react-markdown'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import type { AnchorHTMLAttributes, HTMLAttributes } from 'react'

const CANONICAL_PATH = 'messages/canonical.md'
type MarkdownProps<T extends HTMLElement> = HTMLAttributes<T> & { node?: unknown }

const markdownComponents = {
  h1: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h1 className="text-xl font-semibold text-white" {...props} />
  ),
  h2: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h2 className="text-lg font-semibold text-white" {...props} />
  ),
  p: ({ node, ...props }: MarkdownProps<HTMLParagraphElement>) => (
    <p className="text-sm text-slate-100" {...props} />
  ),
  ul: ({ node, ...props }: MarkdownProps<HTMLUListElement>) => (
    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-100" {...props} />
  ),
  ol: ({ node, ...props }: MarkdownProps<HTMLOListElement>) => (
    <ol
      className="list-decimal space-y-1 pl-5 text-sm text-slate-100"
      {...props}
    />
  ),
  li: ({ node, ...props }: MarkdownProps<HTMLLIElement>) => (
    <li className="text-sm text-slate-100" {...props} />
  ),
  a: ({ node, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    node?: unknown
  }) => (
    <a className="text-cyan-300 underline" {...props} />
  ),
  code: ({ node, ...props }: MarkdownProps<HTMLElement>) => (
    <code
      className="rounded bg-slate-800 px-1 py-0.5 text-xs text-slate-100"
      {...props}
    />
  ),
}

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  const { data: contexts = [], isPending: contextsPending } = useQuery({
    ...convexQuery(api.contexts.list, {}),
  })

  const [selectedContextId, setSelectedContextId] =
    useState<Id<'contexts'> | null>(null)
  const [newContextName, setNewContextName] = useState('')

  useEffect(() => {
    if (!selectedContextId && contexts.length > 0) {
      setSelectedContextId(contexts[0]._id)
    }
  }, [contexts, selectedContextId])

  const {
    data: threads = [],
    isPending: threadsPending,
    isFetching: threadsFetching,
  } = useQuery({
    ...convexQuery(api.threads.listByContext, {
      contextId: selectedContextId as Id<'contexts'>,
    }),
    enabled: Boolean(selectedContextId),
  })

  const [selectedThreadId, setSelectedThreadId] =
    useState<Id<'threads'> | null>(null)
  const [newThreadTitle, setNewThreadTitle] = useState('')

  useEffect(() => {
    if (!threads.length) {
      setSelectedThreadId(null)
      return
    }
    if (!selectedThreadId || !threads.some((t) => t._id === selectedThreadId)) {
      setSelectedThreadId(threads[0]._id)
    }
  }, [threads, selectedThreadId])

  const { data: draftBrief } = useQuery({
    ...convexQuery(api.contextBriefs.getDraft, {
      threadId: selectedThreadId as Id<'threads'>,
    }),
    enabled: Boolean(selectedThreadId),
  })

  const { data: frozenBrief } = useQuery({
    ...convexQuery(api.contextBriefs.getLatestFrozen, {
      threadId: selectedThreadId as Id<'threads'>,
    }),
    enabled: Boolean(selectedThreadId),
  })

  const { data: artifact } = useQuery({
    ...convexQuery(api.artifacts.getLatestByPath, {
      contextId: selectedContextId as Id<'contexts'>,
      path: CANONICAL_PATH,
    }),
    enabled: Boolean(selectedContextId),
  })

  const [draftContent, setDraftContent] = useState('')
  const [draftDirty, setDraftDirty] = useState(false)

  useEffect(() => {
    setDraftDirty(false)
    setDraftContent(draftBrief?.content ?? '')
  }, [selectedThreadId, draftBrief?.content])

  const createContext = useConvexMutation(api.contexts.create)
  const createThread = useConvexMutation(api.threads.create)
  const upsertDraft = useConvexMutation(api.contextBriefs.upsertDraft)
  const freezeDraft = useConvexMutation(api.contextBriefs.freezeDraft)
  const runBuild = useConvexMutation(api.builds.runCanonicalMessage)

  const canCreateThread = Boolean(selectedContextId)
  const canEditBrief = Boolean(selectedThreadId)
  const canFreeze =
    canEditBrief && Boolean(draftBrief && draftBrief.content.trim())
  const canBuild = Boolean(frozenBrief)

  const frozenTimestamp = useMemo(() => {
    if (!frozenBrief?.createdAt) return null
    return new Date(frozenBrief.createdAt).toLocaleString()
  }, [frozenBrief?.createdAt])

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8">
          <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
            Step 1 - Canonical Message
          </p>
          <h1 className="text-3xl font-semibold text-white">
            Context brief to frozen snapshot to markdown message
          </h1>
          <p className="mt-2 max-w-2xl text-slate-300">
            Build the smallest end-to-end loop: capture context, freeze it, and
            generate a single markdown artifact at
            <span className="font-mono"> {CANONICAL_PATH}</span>.
          </p>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.1fr,0.9fr]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white">Setup</h2>
            <p className="mt-1 text-sm text-slate-400">
              Start by creating a context and thread.
            </p>

            <div className="mt-6 grid gap-4">
              <div className="grid gap-2">
                <label className="text-sm text-slate-300">Context</label>
                <div className="flex flex-wrap gap-2">
                  <select
                    className="min-w-[220px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    disabled={contextsPending || contexts.length === 0}
                    value={selectedContextId ?? ''}
                    onChange={(event) =>
                      setSelectedContextId(
                        event.target.value as Id<'contexts'>,
                      )
                    }
                  >
                    {contexts.map((context) => (
                      <option key={context._id} value={context._id}>
                        {context.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    placeholder="New context name"
                    value={newContextName}
                    onChange={(event) => setNewContextName(event.target.value)}
                  />
                  <button
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500"
                    onClick={async () => {
                      const id = await createContext({
                        name: newContextName,
                      })
                      setNewContextName('')
                      setSelectedContextId(id)
                    }}
                  >
                    Create
                  </button>
                </div>
              </div>

              <div className="grid gap-2">
                <label className="text-sm text-slate-300">Thread</label>
                <div className="flex flex-wrap gap-2">
                  <select
                    className="min-w-[220px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    disabled={!selectedContextId || threadsPending}
                    value={selectedThreadId ?? ''}
                    onChange={(event) =>
                      setSelectedThreadId(
                        event.target.value as Id<'threads'>,
                      )
                    }
                  >
                    {threads.map((thread) => (
                      <option key={thread._id} value={thread._id}>
                        {thread.title}
                      </option>
                    ))}
                  </select>
                  <input
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    placeholder="New thread title"
                    value={newThreadTitle}
                    onChange={(event) => setNewThreadTitle(event.target.value)}
                  />
                  <button
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
                    disabled={!canCreateThread}
                    onClick={async () => {
                      if (!selectedContextId) return
                      const id = await createThread({
                        contextId: selectedContextId,
                        title: newThreadTitle,
                      })
                      setNewThreadTitle('')
                      setSelectedThreadId(id)
                    }}
                  >
                    Create
                  </button>
                </div>
                {threadsFetching && (
                  <p className="text-xs text-slate-500">
                    Refreshing threads…
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white">Build Status</h2>
            <p className="mt-1 text-sm text-slate-400">
              Latest frozen snapshot drives the canonical message.
            </p>
            <div className="mt-4 space-y-2 text-sm text-slate-300">
              <div>
                <span className="text-slate-400">Frozen brief:</span>{' '}
                {frozenBrief ? 'Ready' : 'None yet'}
              </div>
              <div>
                <span className="text-slate-400">Frozen at:</span>{' '}
                {frozenTimestamp ?? '-'}
              </div>
              <div>
                <span className="text-slate-400">Artifact path:</span>{' '}
                <span className="font-mono">{CANONICAL_PATH}</span>
              </div>
              <div>
                <span className="text-slate-400">Latest version:</span>{' '}
                {artifact ? 'Available' : 'Not built yet'}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1.1fr,0.9fr]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Context Brief</h2>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={!canEditBrief}
                  onClick={async () => {
                    if (!selectedContextId || !selectedThreadId) return
                    await upsertDraft({
                      contextId: selectedContextId,
                      threadId: selectedThreadId,
                      content: draftContent,
                    })
                    setDraftDirty(false)
                  }}
                >
                  Save Draft
                </button>
                <button
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                  disabled={!canFreeze}
                  onClick={async () => {
                    if (!selectedContextId || !selectedThreadId) return
                    await freezeDraft({
                      contextId: selectedContextId,
                      threadId: selectedThreadId,
                    })
                  }}
                >
                  Freeze Snapshot
                </button>
              </div>
            </div>
            <textarea
              className="mt-4 min-h-[260px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              placeholder={
                canEditBrief
                  ? 'Draft your context brief here...'
                  : 'Create a context and thread to start drafting.'
              }
              value={draftContent}
              onChange={(event) => {
                setDraftContent(event.target.value)
                setDraftDirty(true)
              }}
              disabled={!canEditBrief}
            />
            {draftDirty && (
              <p className="mt-2 text-xs text-amber-300">
                Draft has unsaved changes.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Canonical Message
              </h2>
              <button
                className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
                disabled={!canBuild}
                onClick={async () => {
                  if (!selectedContextId || !selectedThreadId) return
                  await runBuild({
                    contextId: selectedContextId,
                    threadId: selectedThreadId,
                    path: CANONICAL_PATH,
                  })
                }}
              >
                Build Message
              </button>
            </div>
            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
              {artifact ? (
                <ReactMarkdown
                  className="space-y-3"
                  components={markdownComponents}
                >
                  {artifact.content}
                </ReactMarkdown>
              ) : (
                <p className="text-slate-500">
                  No message built yet. Freeze a brief, then run Build.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
