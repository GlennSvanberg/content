import { convexQuery, useConvexMutation } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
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

export const Route = createFileRoute('/build')({
  component: BuildMode,
})

function BuildMode() {
  const { data: contexts = [] } = useQuery({
    ...convexQuery(api.contexts.list, {}),
  })

  const [selectedContextId, setSelectedContextId] =
    useState<Id<'contexts'> | null>(null)

  useEffect(() => {
    if (!selectedContextId && contexts.length > 0) {
      setSelectedContextId(contexts[0]._id)
    }
  }, [contexts, selectedContextId])

  const { data: threads = [] } = useQuery({
    ...convexQuery(api.threads.listByContext, {
      contextId: selectedContextId as Id<'contexts'>,
    }),
    enabled: Boolean(selectedContextId),
  })

  const [selectedThreadId, setSelectedThreadId] =
    useState<Id<'threads'> | null>(null)

  useEffect(() => {
    if (!threads.length) {
      setSelectedThreadId(null)
      return
    }
    if (!selectedThreadId || !threads.some((t) => t._id === selectedThreadId)) {
      setSelectedThreadId(threads[0]._id)
    }
  }, [threads, selectedThreadId])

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

  const { data: runs = [] } = useQuery({
    ...convexQuery(api.builds.listRunsByThread, {
      threadId: selectedThreadId as Id<'threads'>,
    }),
    enabled: Boolean(selectedThreadId),
  })

  const runBuild = useConvexMutation(api.builds.runCanonicalMessage)

  const latestRun = runs.length > 0 ? runs[0] : null
  const isRunning = latestRun ? latestRun.status === 'running' : false
  const canBuild = Boolean(frozenBrief) && !isRunning

  const frozenTimestamp = useMemo(() => {
    if (!frozenBrief) return null
    return new Date(frozenBrief.createdAt).toLocaleString()
  }, [frozenBrief])

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Build & Review
            </p>
            <h1 className="text-3xl font-semibold text-white">
              Turn the brief into a draft you can review
            </h1>
            <p className="mt-2 max-w-2xl text-slate-300">
              Build the article from the frozen context brief, then scan the
              output and decide what to refine next.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-100 transition hover:border-slate-500"
            >
              Back to Chat
            </Link>
            <Link
              to="/message"
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500"
            >
              View Versions
            </Link>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[0.85fr,1.15fr]">
          <div className="grid gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
              <h2 className="text-lg font-semibold text-white">Build inputs</h2>
              <div className="mt-4 grid gap-4">
                <div className="grid gap-2">
                  <label className="text-sm text-slate-300">Context</label>
                  <select
                    className="min-w-[220px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    disabled={contexts.length === 0}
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
                </div>

                <div className="grid gap-2">
                  <label className="text-sm text-slate-300">Thread</label>
                  <select
                    className="min-w-[220px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    disabled={!selectedContextId || threads.length === 0}
                    value={selectedThreadId ?? ''}
                    onChange={(event) =>
                      setSelectedThreadId(event.target.value as Id<'threads'>)
                    }
                  >
                    {threads.map((thread) => (
                      <option key={thread._id} value={thread._id}>
                        {thread.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
              <h2 className="text-lg font-semibold text-white">Frozen brief</h2>
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
                {frozenBrief ? (
                  <ReactMarkdown
                    className="space-y-3"
                    components={markdownComponents}
                  >
                    {frozenBrief.content}
                  </ReactMarkdown>
                ) : (
                  <p className="text-slate-500">
                    No frozen brief yet. Freeze a snapshot in Chat Mode.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
              <h2 className="text-lg font-semibold text-white">Run status</h2>
              <div className="mt-4 space-y-2 text-sm text-slate-300">
                <div>
                  <span className="text-slate-400">Frozen at:</span>{' '}
                  {frozenTimestamp ?? '-'}
                </div>
                <div>
                  <span className="text-slate-400">Artifact path:</span>{' '}
                  <span className="font-mono">{CANONICAL_PATH}</span>
                </div>
                <div>
                  <span className="text-slate-400">Latest run:</span>{' '}
                  {latestRun ? latestRun.status : 'None yet'}
                </div>
                {latestRun &&
                  latestRun.status === 'failed' &&
                  latestRun.error && (
                    <div className="text-rose-300">
                      Error: {latestRun.error}
                    </div>
                  )}
              </div>
              <button
                className="mt-6 w-full rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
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
                {isRunning ? 'Building...' : 'Build Draft'}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">Draft preview</h2>
                <p className="text-sm text-slate-400">
                  Review the generated article and decide what to refine.
                </p>
              </div>
              <Link
                to="/"
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
              >
                Ask for edits in chat
              </Link>
            </div>
            <div className="mt-4 min-h-[320px] rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
              {artifact ? (
                <ReactMarkdown
                  className="space-y-3"
                  components={markdownComponents}
                >
                  {artifact.content}
                </ReactMarkdown>
              ) : (
                <p className="text-slate-500">
                  No draft yet. Build once you have a frozen brief.
                </p>
              )}
            </div>

            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="text-sm font-semibold text-white">
                Review notes
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Commenting is coming next. For now, head back to chat to request
                edits.
              </p>
              <textarea
                className="mt-3 min-h-[120px] w-full resize-none rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-sm text-slate-400"
                placeholder="Add review comments..."
                disabled
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
