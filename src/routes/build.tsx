import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'

type ArtifactKey = 'tweet' | 'linkedinPost' | 'article' | 'podcast'

const ARTIFACTS: Array<{
  key: ArtifactKey
  label: string
  description: string
  highlight: string
}> = [
  {
    key: 'tweet',
    label: 'Tweet',
    description: 'Punchy, concise update for fast sharing.',
    highlight: '<= 280 characters',
  },
  {
    key: 'linkedinPost',
    label: 'LinkedIn post',
    description: 'Professional post with a strong hook and CTA.',
    highlight: '3-5 short paragraphs',
  },
  {
    key: 'article',
    label: 'Article',
    description: 'Short-form article with headings and summary.',
    highlight: '2-4 sections',
  },
  {
    key: 'podcast',
    label: 'Podcast outline',
    description: 'Structured audio outline with segments and outro.',
    highlight: 'Include duration',
  },
]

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

  const [selectedThreadIds, setSelectedThreadIds] = useState<
    Array<Id<'threads'>>
  >([])

  useEffect(() => {
    if (!threads.length) {
      setSelectedThreadIds([])
      return
    }
    setSelectedThreadIds((prev) => {
      const valid = prev.filter((id) => threads.some((t) => t._id === id))
      if (valid.length === 0) {
        return threads.map((thread) => thread._id)
      }
      return valid
    })
  }, [threads])

  const { data: briefs = [] } = useQuery({
    ...convexQuery(api.contextBriefs.getLatestByThreadsAny, {
      contextId: selectedContextId as Id<'contexts'>,
      threadIds: selectedThreadIds,
    }),
    enabled: Boolean(selectedContextId) && selectedThreadIds.length > 0,
  })

  const briefsByThreadId = useMemo(() => {
    return new Map(
      briefs.map((brief) => [brief.threadId, brief] as const),
    )
  }, [briefs])

  const hasAnyBrief = briefs.some((brief) => brief.status !== 'missing')
  const canBuild = Boolean(selectedContextId) && selectedThreadIds.length > 0

  const [buildStatus, setBuildStatus] = useState<
    Record<
      ArtifactKey,
      { state: 'idle' | 'building' | 'success' | 'error'; message?: string }
    >
  >({
    tweet: { state: 'idle' },
    linkedinPost: { state: 'idle' },
    article: { state: 'idle' },
    podcast: { state: 'idle' },
  })

  const updateBuildStatus = (
    key: ArtifactKey,
    state: 'idle' | 'building' | 'success' | 'error',
    message?: string,
  ) => {
    setBuildStatus((prev) => ({
      ...prev,
      [key]: { state, message },
    }))
  }

  const handleBuild = async (artifactKey: ArtifactKey) => {
    if (!selectedContextId || !selectedThreadIds.length) return
    updateBuildStatus(artifactKey, 'building')
    try {
      const response = await fetch('/api/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contextId: selectedContextId,
          threadIds: selectedThreadIds,
          artifactType: artifactKey,
        }),
      })
      if (!response.ok) {
        const text = await response.text().catch(() => '')
        throw new Error(text || 'Build failed.')
      }
      await response.json()
      updateBuildStatus(artifactKey, 'success', 'Built successfully.')
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Build failed.'
      updateBuildStatus(artifactKey, 'error', message)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Build Mode
            </p>
            <h1 className="text-3xl font-semibold text-white">
              Select artifacts to generate
            </h1>
            <p className="mt-2 max-w-2xl text-slate-300">
              Choose the threads that should inform the build, then generate
              the artifacts you need.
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
              to="/message"
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500"
            >
              View Canonical
            </Link>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[0.8fr,1.2fr]">
          <div className="grid gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
              <h2 className="text-lg font-semibold text-white">Build inputs</h2>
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

                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-white">
                      Threads
                    </label>
                    <button
                      className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-60"
                      disabled={!threads.length}
                      onClick={() =>
                        setSelectedThreadIds(threads.map((t) => t._id))
                      }
                    >
                      Select all
                    </button>
                  </div>
                  <div className="mt-3 space-y-2 text-sm text-slate-200">
                    {threads.length ? (
                      threads.map((thread) => {
                        const isSelected = selectedThreadIds.includes(thread._id)
                        const briefStatus =
                          briefsByThreadId.get(thread._id)?.status ?? 'missing'
                        const hasBrief = briefStatus !== 'missing'
                        return (
                          <label
                            key={thread._id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 px-3 py-2"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-slate-600 bg-slate-950"
                                checked={isSelected}
                                onChange={() =>
                                  setSelectedThreadIds((prev) =>
                                    isSelected
                                      ? prev.filter((id) => id !== thread._id)
                                      : [...prev, thread._id],
                                  )
                                }
                              />
                              <span>{thread.title}</span>
                            </div>
                            <span
                              className={`text-xs ${
                                hasBrief ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {hasBrief ? 'Brief' : 'No brief'}
                            </span>
                          </label>
                        )
                      })
                    ) : (
                      <p className="text-xs text-slate-500">
                        No threads found for this context yet.
                      </p>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    {hasAnyBrief
                      ? `${briefs.filter((brief) => brief.status !== 'missing').length} brief(s) found.`
                      : 'No briefs yet. Builds will use thread titles only.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
              <h2 className="text-lg font-semibold text-white">
                Selected briefs
              </h2>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {briefs.length ? (
                  briefs.map((brief) => (
                    <div
                      key={brief.briefId ?? `${brief.threadId}-missing`}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-3"
                    >
                      <div className="text-xs uppercase tracking-[0.2em] text-slate-500">
                        {brief.threadTitle}
                      </div>
                      <p className="mt-2 text-xs text-slate-400">
                        {brief.status === 'missing'
                          ? 'No brief yet'
                          : `Saved ${new Date(
                              brief.createdAt ?? Date.now(),
                            ).toLocaleString()}`}
                      </p>
                      <p className="mt-2 text-sm text-slate-100">
                        {brief.content || 'No brief content yet.'}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">
                    Select threads with frozen briefs to preview them here.
                  </p>
                )}
              </div>
            </div>

          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Artifacts to build
                </h2>
                <p className="text-sm text-slate-400">
                  Choose what to generate from the selected briefs.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4">
              {ARTIFACTS.map((artifact) => {
                const status = buildStatus[artifact.key]
                return (
                  <div
                    key={artifact.key}
                    className="rounded-2xl border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-white">
                          {artifact.label}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {artifact.description}
                        </p>
                      </div>
                      <div className="text-xs text-amber-300">
                        {artifact.highlight}
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
                        disabled={!canBuild || status.state === 'building'}
                        onClick={() => handleBuild(artifact.key)}
                      >
                        {status.state === 'building'
                          ? 'Building...'
                          : 'Build artifact'}
                      </button>
                      <Link
                        to="/artifacts/$type"
                        params={{ type: artifact.key }}
                        search={{
                          contextId: selectedContextId ?? undefined,
                        }}
                        className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-200 transition hover:border-slate-500"
                      >
                        View artifact
                      </Link>
                    </div>
                    {status.state === 'error' && status.message && (
                      <p className="mt-2 text-xs text-rose-300">
                        {status.message}
                      </p>
                    )}
                    {status.state === 'success' && status.message && (
                      <p className="mt-2 text-xs text-emerald-300">
                        {status.message}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
