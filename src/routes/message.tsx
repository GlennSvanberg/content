import { convexQuery } from '@convex-dev/react-query'
import { useQuery, useQueryClient } from '@tanstack/react-query'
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

export const Route = createFileRoute('/message')({
  component: MessageViewer,
})

function MessageViewer() {
  const { data: contexts = [] } = useQuery({
    ...convexQuery(api.contexts.list, {}),
  })

  const [selectedContextId, setSelectedContextId] =
    useState<Id<'contexts'> | null>(null)
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null,
  )

  useEffect(() => {
    if (!selectedContextId && contexts.length > 0) {
      setSelectedContextId(contexts[0]._id)
    }
  }, [contexts, selectedContextId])

  const { data: artifact } = useQuery({
    ...convexQuery(api.artifacts.getLatestByPath, {
      contextId: selectedContextId as Id<'contexts'>,
      path: CANONICAL_PATH,
    }),
    enabled: Boolean(selectedContextId),
  })

  const { data: versions = [] } = useQuery({
    ...convexQuery(api.artifactVersions.listByArtifact, {
      artifactId: (artifact?.artifactId ?? '') as Id<'artifacts'>,
    }),
    enabled: Boolean(artifact?.artifactId),
  })

  const variantsQuery = useMemo(
    () =>
      convexQuery(api.variants.listBySourceWithLatest, {
        sourceArtifactId: (artifact?.artifactId ?? '') as Id<'artifacts'>,
      }),
    [artifact?.artifactId],
  )

  const { data: variants = [] } = useQuery({
    ...variantsQuery,
    enabled: Boolean(artifact?.artifactId),
  })

  const { data: comments = [] } = useQuery({
    ...convexQuery(api.comments.listByVersion, {
      versionId: (selectedVersionId ?? '') as Id<'artifactVersions'>,
    }),
    enabled: Boolean(selectedVersionId),
  })

  const sortedVersions = useMemo(() => {
    return [...versions].sort((a, b) => b.createdAt - a.createdAt)
  }, [versions])

  useEffect(() => {
    if (!sortedVersions.length) {
      setSelectedVersionId(null)
      return
    }
    setSelectedVersionId((prev) => prev ?? sortedVersions[0]._id)
  }, [sortedVersions])

  const selectedVersion = useMemo(() => {
    if (!selectedVersionId) return null
    return sortedVersions.find((version) => version._id === selectedVersionId)
  }, [selectedVersionId, sortedVersions])

  const lastUpdated = useMemo(() => {
    if (!artifact?.updatedAt) return null
    return new Date(artifact.updatedAt).toLocaleString()
  }, [artifact])

  const queryClient = useQueryClient()
  const [selectedChannel, setSelectedChannel] = useState('Slack')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [generateSuccess, setGenerateSuccess] = useState<string | null>(null)

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Viewer
            </p>
            <h1 className="text-3xl font-semibold text-white">
              Canonical message (source)
            </h1>
            <p className="mt-2 max-w-2xl text-slate-300">
              This is the source narrative used for distribution variants. Use
              it to review the core message and check version history.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/chat"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-100 transition hover:border-slate-500"
            >
              Back to Chat
            </Link>
            <Link
              to="/build"
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500"
            >
              Go to Build
            </Link>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[0.6fr,1.4fr]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white">Controls</h2>
            <div className="mt-4 grid gap-4 text-sm text-slate-300">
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
              <div>
                <span className="text-slate-400">Path:</span>{' '}
                <span className="font-mono">{CANONICAL_PATH}</span>
              </div>
              <div>
                <span className="text-slate-400">Last updated:</span>{' '}
                {lastUpdated ?? '-'}
              </div>
              <div className="grid gap-2">
                <label className="text-sm text-slate-300">Version</label>
                <select
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  disabled={sortedVersions.length === 0}
                  value={selectedVersionId ?? ''}
                  onChange={(event) => setSelectedVersionId(event.target.value)}
                >
                  {sortedVersions.map((version) => (
                    <option key={version._id} value={version._id}>
                      {new Date(version.createdAt).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-500">
                Select a version to compare the evolution of the message.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white">Message</h2>
            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
              {selectedVersion ? (
                <div className="space-y-3">
                  <ReactMarkdown components={markdownComponents}>
                    {selectedVersion.content}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="text-slate-500">
                  No message built yet. Run a build from the frozen brief.
                </p>
              )}
            </div>
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="text-sm font-semibold text-white">
                Review notes
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Notes captured for this version.
              </p>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {comments.length > 0 ? (
                  comments.map((comment) => (
                    <div
                      key={comment._id}
                      className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2"
                    >
                      <div className="text-xs text-slate-500">
                        {new Date(comment.createdAt).toLocaleString()}
                      </div>
                      <p className="mt-1 text-sm text-slate-100">
                        {comment.content}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">
                    No notes for this version yet.
                  </p>
                )}
              </div>
            </div>
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="text-sm font-semibold text-white">
                Distribution variants
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Generate channel-specific versions from the selected canonical
                message.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr,auto] sm:items-end">
                <div className="grid gap-2">
                  <label className="text-xs uppercase tracking-[0.2em] text-slate-500">
                    Channel
                  </label>
                  <select
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                    value={selectedChannel}
                    onChange={(event) => setSelectedChannel(event.target.value)}
                    disabled={!selectedVersionId || isGenerating}
                  >
                    <option value="Slack">Slack</option>
                    <option value="Email">Email</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Blog">Blog</option>
                  </select>
                </div>
                <button
                  className="h-10 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
                  disabled={!selectedVersionId || !artifact || isGenerating}
                  onClick={async () => {
                    if (!selectedContextId || !artifact || !selectedVersionId) {
                      return
                    }
                    setIsGenerating(true)
                    setGenerateError(null)
                    setGenerateSuccess(null)
                    try {
                      const response = await fetch('/api/distribute', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          contextId: selectedContextId,
                          sourceArtifactId: artifact.artifactId,
                          sourceVersionId: selectedVersionId,
                          channel: selectedChannel,
                        }),
                      })
                      if (!response.ok) {
                        const text = await response.text().catch(() => '')
                        throw new Error(text || 'Unable to generate variant.')
                      }
                      await response.json()
                      await queryClient.invalidateQueries({
                        queryKey: variantsQuery.queryKey,
                      })
                      setGenerateSuccess(`${selectedChannel} variant updated.`)
                    } catch (error) {
                      const message =
                        error instanceof Error
                          ? error.message
                          : 'Unable to generate variant.'
                      setGenerateError(message)
                    } finally {
                      setIsGenerating(false)
                    }
                  }}
                >
                  {isGenerating ? 'Generating...' : 'Generate variant'}
                </button>
              </div>
              {generateError && (
                <p className="mt-2 text-xs text-rose-300">{generateError}</p>
              )}
              {generateSuccess && (
                <p className="mt-2 text-xs text-emerald-300">
                  {generateSuccess}
                </p>
              )}
              <div className="mt-6 grid gap-4">
                {variants.length > 0 ? (
                  variants.map((variant) => (
                    <div
                      key={variant.artifactId}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs uppercase tracking-[0.2em] text-slate-500">
                            {variant.channel ?? 'Variant'}
                          </div>
                          <div className="mt-1 text-xs text-slate-400">
                            {variant.updatedAt
                              ? new Date(variant.updatedAt).toLocaleString()
                              : 'No updates yet'}
                          </div>
                        </div>
                        <div className="text-xs text-slate-500">
                          {variant.path}
                        </div>
                      </div>
                      <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-slate-100">
                        {variant.content ? (
                          <ReactMarkdown components={markdownComponents}>
                            {variant.content}
                          </ReactMarkdown>
                        ) : (
                          <p className="text-slate-500">
                            No content yet. Generate a variant to populate it.
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">
                    No variants yet. Generate one to start distribution.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
