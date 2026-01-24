import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import ReactMarkdown from 'react-markdown'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { AnchorHTMLAttributes, HTMLAttributes } from 'react'

type ArtifactKey = 'tweet' | 'linkedinPost' | 'article' | 'podcast'

const ARTIFACT_CONFIG: Record<
  ArtifactKey,
  { label: string; path: string; description: string }
> = {
  tweet: {
    label: 'Tweet',
    path: 'artifacts/tweet.md',
    description: 'Single short update designed for fast sharing.',
  },
  linkedinPost: {
    label: 'LinkedIn post',
    path: 'artifacts/linkedin-post.md',
    description: 'Professional post with a hook, body, and CTA.',
  },
  article: {
    label: 'Article',
    path: 'artifacts/article.md',
    description: 'Short-form article with headings and summary.',
  },
  podcast: {
    label: 'Podcast outline',
    path: 'artifacts/podcast.md',
    description: 'Structured outline with segments and outro.',
  },
}

type MarkdownProps<T extends HTMLElement> = HTMLAttributes<T> & { node?: unknown }

const markdownComponents = {
  h1: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h1 className="text-2xl font-semibold text-white" {...props} />
  ),
  h2: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h2 className="text-xl font-semibold text-white" {...props} />
  ),
  h3: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h3 className="text-lg font-semibold text-white" {...props} />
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

export const Route = createFileRoute('/artifacts/$type')({
  validateSearch: (search) => ({
    contextId:
      typeof search.contextId === 'string' ? search.contextId : undefined,
  }),
  component: ArtifactViewer,
})

function ArtifactViewer() {
  const { type } = Route.useParams()
  const search = Route.useSearch()
  const isValidType = Object.prototype.hasOwnProperty.call(
    ARTIFACT_CONFIG,
    type,
  )
  const artifactType = isValidType ? (type as ArtifactKey) : null
  const config: { label: string; path: string; description: string } | null =
    artifactType ? ARTIFACT_CONFIG[artifactType] : null
  const configPath = config ? config.path : ''

  const { data: contexts = [] } = useQuery({
    ...convexQuery(api.contexts.list, {}),
  })

  const [selectedContextId, setSelectedContextId] =
    useState<Id<'contexts'> | null>(null)
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null,
  )

  useEffect(() => {
    if (!contexts.length) return
    if (
      search.contextId &&
      contexts.some((context) => context._id === search.contextId)
    ) {
      setSelectedContextId(search.contextId as Id<'contexts'>)
      return
    }
    if (!selectedContextId || !contexts.some((c) => c._id === selectedContextId)) {
      setSelectedContextId(contexts[0]._id)
    }
  }, [contexts, search.contextId, selectedContextId])

  const { data: artifact } = useQuery({
    ...convexQuery(api.artifacts.getLatestByPath, {
      contextId: selectedContextId as Id<'contexts'>,
      path: configPath,
    }),
    enabled: Boolean(selectedContextId && config),
  })

  const { data: versions = [] } = useQuery({
    ...convexQuery(api.artifactVersions.listByArtifact, {
      artifactId: (artifact?.artifactId ?? '') as Id<'artifacts'>,
    }),
    enabled: Boolean(artifact?.artifactId),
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

  const contentLength = selectedVersion?.content.length ?? 0

  if (!config) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <p className="text-sm text-slate-400">Unknown artifact type.</p>
          <Link to="/build" className="mt-4 inline-flex text-cyan-300 underline">
            Back to Build
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Artifact Viewer
            </p>
            <h1 className="text-3xl font-semibold text-white">{config.label}</h1>
            <p className="mt-2 max-w-2xl text-slate-300">
              {config.description}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/build"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-100 transition hover:border-slate-500"
            >
              Back to Build
            </Link>
            <Link
              to="/message"
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500"
            >
              View Canonical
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
                <span className="font-mono">{config.path}</span>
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
                {sortedVersions.length
                  ? 'Pick a version to review.'
                  : 'No versions yet.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">{config.label}</h2>
              {artifactType === 'tweet' && (
                <div className="text-xs text-amber-300">
                  {contentLength} / 280 chars
                </div>
              )}
            </div>
            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
              {selectedVersion ? (
                <div
                  className={`space-y-3 ${
                    artifactType === 'tweet'
                      ? 'text-base leading-relaxed'
                      : 'text-sm'
                  }`}
                >
                  <ReactMarkdown components={markdownComponents}>
                    {selectedVersion.content}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="text-slate-500">
                  No artifact built yet. Generate it from Build Mode.
                </p>
              )}
            </div>
            {artifactType === 'linkedinPost' && (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400">
                Keep paragraphs short for easy scanning on mobile.
              </div>
            )}
            {artifactType === 'article' && (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400">
                Ensure headings and summary match the core narrative.
              </div>
            )}
            {artifactType === 'podcast' && (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400">
                Confirm each segment has a clear takeaway and timing.
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
