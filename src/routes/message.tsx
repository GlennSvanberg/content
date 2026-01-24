import { convexQuery } from '@convex-dev/react-query'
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

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Viewer
            </p>
            <h1 className="text-3xl font-semibold text-white">
              Canonical message viewer
            </h1>
            <p className="mt-2 max-w-2xl text-slate-300">
              Read the latest message, inspect earlier versions, and confirm
              what is ready to distribute.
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
          </div>
        </section>
      </div>
    </main>
  )
}
