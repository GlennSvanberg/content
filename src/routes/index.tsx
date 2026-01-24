import { convexQuery, useConvexMutation } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import ReactMarkdown from 'react-markdown'
import { useEffect, useMemo, useRef, useState } from 'react'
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

  const { data: runs = [] } = useQuery({
    ...convexQuery(api.builds.listRunsByThread, {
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

  const { data: messages = [] } = useQuery({
    ...convexQuery(api.messages.listByThread, {
      threadId: selectedThreadId as Id<'threads'>,
    }),
    enabled: Boolean(selectedThreadId),
  })

  const [draftContent, setDraftContent] = useState('')
  const [draftDirty, setDraftDirty] = useState(false)
  const [messageInput, setMessageInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [streamingReply, setStreamingReply] = useState('')
  const [streamingPhase, setStreamingPhase] = useState<
    'idle' | 'thinking' | 'responding'
  >('idle')
  const [streamingToolCalls, setStreamingToolCalls] = useState<
    Array<{ id: string; name: string; arguments: string; status: string }>
  >([])
  const [mobileView, setMobileView] = useState<'contexts' | 'threads' | 'chat'>(
    'contexts',
  )
  const [chatTab, setChatTab] = useState<'chat' | 'brief'>('chat')
  const chatScrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setDraftDirty(false)
    setDraftContent(draftBrief?.content ?? '')
  }, [selectedThreadId, draftBrief?.content])

  useEffect(() => {
    setMessageInput('')
    setIsSending(false)
    setChatError(null)
    setStreamingReply('')
    setStreamingPhase('idle')
    setStreamingToolCalls([])
  }, [selectedThreadId])

  useEffect(() => {
    if (!selectedContextId) {
      setMobileView('contexts')
      return
    }
    if (!selectedThreadId) {
      setMobileView('threads')
      return
    }
    setMobileView('chat')
  }, [selectedContextId, selectedThreadId])

  useEffect(() => {
    const node = chatScrollRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [messages, streamingReply, streamingToolCalls, chatTab, selectedThreadId])

  const selectedContext = useMemo(
    () => contexts.find((context) => context._id === selectedContextId) ?? null,
    [contexts, selectedContextId],
  )

  const selectedThread = useMemo(
    () => threads.find((thread) => thread._id === selectedThreadId) ?? null,
    [threads, selectedThreadId],
  )

  const createContext = useConvexMutation(api.contexts.create)
  const createThread = useConvexMutation(api.threads.create)
  const upsertDraft = useConvexMutation(api.contextBriefs.upsertDraft)
  const freezeDraft = useConvexMutation(api.contextBriefs.freezeDraft)
  const sendMessage = useConvexMutation(api.messages.send)
  const upsertArtifact = useConvexMutation(api.artifacts.upsertByPath)

  const canCreateThread = Boolean(selectedContextId)
  const canEditBrief = Boolean(selectedThreadId)
  const canFreeze =
    canEditBrief && Boolean(draftBrief && draftBrief.content.trim())
  const latestRun = runs.length > 0 ? runs[0] : null

  const frozenTimestamp = useMemo(() => {
    if (!frozenBrief) return null
    return new Date(frozenBrief.createdAt).toLocaleString()
  }, [frozenBrief])

  const canSendMessage =
    Boolean(selectedContextId && selectedThreadId) &&
    Boolean(messageInput.trim()) &&
    !isSending

  const applyToolCalls = async (
    toolCalls: Array<{ name: string; arguments: string }>,
  ) => {
    for (const call of toolCalls) {
      if (call.name === 'update_context_brief') {
        try {
          const args = JSON.parse(call.arguments) as {
            content?: string
            mode?: 'replace' | 'append'
          }
          if (!args.content?.trim()) continue
          const mode = args.mode === 'append' ? 'append' : 'replace'
          const existing = draftContent.trim()
          const nextContent =
            mode === 'append' && existing
              ? `${existing}\n\n${args.content.trim()}`
              : args.content.trim()
          await upsertDraft({
            contextId: selectedContextId as Id<'contexts'>,
            threadId: selectedThreadId as Id<'threads'>,
            content: nextContent,
          })
          setDraftContent(nextContent)
          setDraftDirty(false)
        } catch {
          continue
        }
      }

      if (call.name === 'update_canonical_message') {
        try {
          const args = JSON.parse(call.arguments) as { content?: string }
          if (!args.content?.trim()) continue
          await upsertArtifact({
            contextId: selectedContextId as Id<'contexts'>,
            path: CANONICAL_PATH,
            content: args.content.trim(),
          })
        } catch {
          continue
        }
      }
    }
  }

  const withTimeout = async <T,>(
    promise: Promise<T>,
    ms: number,
    label: string,
  ): Promise<T> => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`))
      }, ms)
    })
    try {
      return (await Promise.race([promise, timeout])) as T
    } finally {
      if (timeoutId) clearTimeout(timeoutId)
    }
  }

  const handleSendMessage = async (intent: 'chat' | 'edit-draft') => {
    if (!selectedContextId || !selectedThreadId) return
    const content = messageInput.trim()
    if (!content) return
    if (intent === 'edit-draft' && !artifact?.content) {
      setChatError('Build a draft first before requesting edits.')
      return
    }

    setIsSending(true)
    setChatError(null)
    setStreamingReply('')
    setStreamingPhase('thinking')
    setStreamingToolCalls([])

    try {
      const userMessage =
        intent === 'edit-draft'
          ? `Please update the draft article with this request:\n${content}`
          : content

      await withTimeout(
        sendMessage({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          role: 'user',
          content: userMessage,
        }),
        15_000,
        'Saving message',
      )

      const history = [
        ...messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
        { role: 'user' as const, content: userMessage },
      ].slice(-12)

      const controller = new AbortController()
      const abortId = setTimeout(() => controller.abort(), 60_000)
      const response = await withTimeout(
        fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contextId: selectedContextId,
            threadId: selectedThreadId,
            message: userMessage,
            history,
            brief: draftBrief?.content ?? '',
            draft: artifact?.content ?? '',
          }),
          signal: controller.signal,
        }),
        65_000,
        'Chat request',
      ).finally(() => clearTimeout(abortId))

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'Chat request failed.')
      }

      const reader = response.body?.getReader()
      if (!reader) {
        const fallback = (await response.json()) as {
          reply?: string
          toolCalls?: Array<{ name: string; arguments: string }>
        }
        if (fallback.reply?.trim()) {
          await sendMessage({
            contextId: selectedContextId,
            threadId: selectedThreadId,
            role: 'assistant',
            content: fallback.reply.trim(),
          })
        }
        if (fallback.toolCalls?.length) {
          await applyToolCalls(fallback.toolCalls)
        }
        setMessageInput('')
        return
      }

      const decoder = new TextDecoder()
      let buffer = ''
      let finalReply = ''
      let toolCalls: Array<{ name: string; arguments: string }> = []
      let streamError: string | null = null

      for (;;) {
        const { done, value } = await reader.read()
        if (done) {
          break
        }
        buffer += decoder.decode(value, { stream: true })
        let newlineIndex = buffer.indexOf('\n')
        while (newlineIndex !== -1) {
          const line = buffer.slice(0, newlineIndex).trim()
          buffer = buffer.slice(newlineIndex + 1)
          if (line) {
            try {
              const payload = JSON.parse(line) as {
                type: 'delta' | 'done' | 'tool_call'
                text?: string
                reply?: string
                toolCalls?: Array<{ name: string; arguments: string }>
                id?: string
                name?: string
                arguments?: string
                status?: string
              }
              if (payload.type === 'delta' && payload.text) {
                finalReply += payload.text
                setStreamingReply(finalReply)
                setStreamingPhase('responding')
              }
              if (payload.type === 'tool_call' && payload.id && payload.name) {
                setStreamingToolCalls((prev) => {
                  const next = [...prev]
                  const index = next.findIndex((item) => item.id === payload.id)
                  const entry = {
                    id: payload.id,
                    name: payload.name,
                    arguments: payload.arguments ?? '',
                    status: payload.status ?? 'streaming',
                  }
                  if (index === -1) {
                    next.push(entry)
                  } else {
                    next[index] = { ...next[index], ...entry }
                  }
                  return next
                })
              }
              if (payload.type === 'error' && typeof (payload as any).error === 'string') {
                streamError = (payload as any).error
                setChatError(streamError)
              }
              if (payload.type === 'done') {
                if (payload.reply) {
                  finalReply = payload.reply
                  setStreamingReply(payload.reply)
                }
                toolCalls = payload.toolCalls ?? []
              }
            } catch {
              continue
            }
          }
          newlineIndex = buffer.indexOf('\n')
        }
      }

      if (!streamError && finalReply.trim()) {
        await sendMessage({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          role: 'assistant',
          content: finalReply.trim(),
        })
      }

      if (!streamError && toolCalls.length) {
        await applyToolCalls(toolCalls)
      }

      setMessageInput('')
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to send message.'
      setChatError(message)
    } finally {
      setIsSending(false)
      setStreamingPhase('idle')
    }
  }

  const handleSummarizeBrief = async () => {
    if (!selectedContextId || !selectedThreadId) return
    if (!messages.length) {
      setChatError('Add some chat messages before summarizing.')
      return
    }

    setIsSending(true)
    setChatError(null)
    setStreamingReply('')

    const instruction =
      'Summarize the conversation into the context brief. Replace the brief with a concise, structured summary (goals, audience, key points, tone, CTA if any). Use update_context_brief.'

    try {
      await sendMessage({
        contextId: selectedContextId,
        threadId: selectedThreadId,
        role: 'user',
        content: instruction,
      })

      const history = [
        ...messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
        { role: 'user' as const, content: instruction },
      ].slice(-12)

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          message: instruction,
          history,
          brief: draftBrief?.content ?? '',
          draft: artifact?.content ?? '',
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'Chat request failed.')
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('Chat stream unavailable.')
      }

      const decoder = new TextDecoder()
      let buffer = ''
      let finalReply = ''
      let toolCalls: Array<{ name: string; arguments: string }> = []
      let streamError: string | null = null

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let newlineIndex = buffer.indexOf('\n')
        while (newlineIndex !== -1) {
          const line = buffer.slice(0, newlineIndex).trim()
          buffer = buffer.slice(newlineIndex + 1)
          if (line) {
            try {
              const payload = JSON.parse(line) as {
                type: 'delta' | 'done'
                text?: string
                reply?: string
                toolCalls?: Array<{ name: string; arguments: string }>
              }
              if (payload.type === 'delta' && payload.text) {
                finalReply += payload.text
                setStreamingReply(finalReply)
              }
              if (payload.type === 'error' && typeof (payload as any).error === 'string') {
                streamError = (payload as any).error
                setChatError(streamError)
              }
              if (payload.type === 'done') {
                if (payload.reply) {
                  finalReply = payload.reply
                  setStreamingReply(payload.reply)
                }
                toolCalls = payload.toolCalls ?? []
              }
            } catch {
              continue
            }
          }
          newlineIndex = buffer.indexOf('\n')
        }
      }

      if (!streamError && finalReply.trim()) {
        await sendMessage({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          role: 'assistant',
          content: finalReply.trim(),
        })
      }

      if (!streamError && toolCalls.length) {
        await applyToolCalls(toolCalls)
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to summarize.'
      setChatError(message)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <main className="relative h-screen overflow-hidden bg-slate-950 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.16),_transparent_55%)]" />
      <div className="relative mx-auto flex h-full max-w-6xl flex-col px-4 py-4">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Context Builder
            </p>
            <h1 className="text-xl font-semibold text-white">
              Chat, shape the brief, then build
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/build"
              className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500"
            >
              Build & Review
            </Link>
            <Link
              to="/message"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-100 transition hover:border-slate-500"
            >
              Versions
            </Link>
          </div>
        </header>

        <div className="grid flex-1 gap-4 overflow-hidden lg:grid-cols-[0.9fr,0.9fr,1.2fr]">
          <section
            className={`flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-lg ${
              mobileView === 'contexts' ? 'flex' : 'hidden'
            } lg:flex`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Contexts</h2>
                <p className="text-xs text-slate-400">
                  Pick a context to keep the idea focused.
                </p>
              </div>
            </div>

            <div className="mt-4 grid flex-1 gap-3 overflow-y-auto pr-1">
              {contexts.length ? (
                contexts.map((context) => {
                  const isActive = context._id === selectedContextId
                  return (
                    <button
                      key={context._id}
                      className={`rounded-xl border px-4 py-3 text-left transition ${
                        isActive
                          ? 'border-cyan-500 bg-cyan-500/10 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600'
                      }`}
                      onClick={() => {
                        setSelectedContextId(context._id)
                        setMobileView('threads')
                      }}
                    >
                      <div className="text-sm font-semibold">{context.name}</div>
                      <div className="mt-1 text-xs text-slate-400">
                        Created {new Date(context.createdAt).toLocaleDateString()}
                      </div>
                    </button>
                  )
                })
              ) : (
                <p className="text-sm text-slate-500">
                  No contexts yet. Create your first one below.
                </p>
              )}
            </div>

            <div className="mt-4 border-t border-slate-800 pt-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">
                New context
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  placeholder="Context name"
                  value={newContextName}
                  onChange={(event) => setNewContextName(event.target.value)}
                />
                <button
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
                  disabled={!newContextName.trim()}
                  onClick={async () => {
                    const id = await createContext({
                      name: newContextName,
                    })
                    setNewContextName('')
                    setSelectedContextId(id)
                    setMobileView('threads')
                  }}
                >
                  Create
                </button>
              </div>
            </div>
          </section>

          <section
            className={`flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-lg ${
              mobileView === 'threads' ? 'flex' : 'hidden'
            } lg:flex`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  {mobileView === 'threads' && (
                    <button
                      className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:border-slate-500 lg:hidden"
                      onClick={() => setMobileView('contexts')}
                    >
                      Back
                    </button>
                  )}
                  <h2 className="text-base font-semibold text-white">Threads</h2>
                </div>
                <p className="text-xs text-slate-400">
                  {selectedContext ? selectedContext.name : 'Choose a context'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid flex-1 gap-3 overflow-y-auto pr-1">
              {selectedContextId && threads.length ? (
                threads.map((thread) => {
                  const isActive = thread._id === selectedThreadId
                  return (
                    <button
                      key={thread._id}
                      className={`rounded-xl border px-4 py-3 text-left transition ${
                        isActive
                          ? 'border-cyan-500 bg-cyan-500/10 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600'
                      }`}
                      onClick={() => {
                        setSelectedThreadId(thread._id)
                        setMobileView('chat')
                      }}
                    >
                      <div className="text-sm font-semibold">{thread.title}</div>
                      <div className="mt-1 text-xs text-slate-400">
                        Started {new Date(thread.createdAt).toLocaleDateString()}
                      </div>
                    </button>
                  )
                })
              ) : (
                <p className="text-sm text-slate-500">
                  {selectedContextId
                    ? 'No threads yet. Start a new conversation below.'
                    : 'Select a context to see its threads.'}
                </p>
              )}
            </div>

            <div className="mt-4 border-t border-slate-800 pt-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">
                New thread
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  placeholder="Thread title"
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
                    setMobileView('chat')
                  }}
                >
                  Start
                </button>
              </div>
              {threadsFetching && (
                <p className="mt-2 text-xs text-slate-500">
                  Refreshing threads...
                </p>
              )}
            </div>
          </section>

          <section
            className={`flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-lg ${
              mobileView === 'chat' ? 'flex' : 'hidden'
            } lg:flex`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  {mobileView === 'chat' && (
                    <button
                      className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:border-slate-500 lg:hidden"
                      onClick={() => setMobileView('threads')}
                    >
                      Back
                    </button>
                  )}
                  <h2 className="text-base font-semibold text-white">Chat</h2>
                </div>
                <p className="text-xs text-slate-400">
                  {selectedThread
                    ? selectedThread.title
                    : 'Choose a thread to start chatting.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>
                  Frozen: {frozenBrief ? 'Ready' : 'Not yet'}
                </span>
                {frozenTimestamp && <span>{frozenTimestamp}</span>}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  chatTab === 'chat'
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
                onClick={() => setChatTab('chat')}
              >
                Conversation
              </button>
              <button
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  chatTab === 'brief'
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
                onClick={() => setChatTab('brief')}
              >
                Context Brief
              </button>
              {latestRun && latestRun.status === 'failed' && latestRun.error && (
                <span className="text-xs text-rose-300">
                  {latestRun.error}
                </span>
              )}
            </div>

            {chatTab === 'chat' ? (
              <div className="mt-4 flex flex-1 flex-col overflow-hidden">
                <div
                  ref={chatScrollRef}
                  className="flex-1 space-y-4 overflow-y-auto pr-2 text-sm"
                >
                  {messages.length > 0 ? (
                    messages.map((message) => {
                      const isUser = message.role === 'user'
                      return (
                        <div
                          key={message._id}
                          className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2 leading-relaxed ${
                              isUser
                                ? 'bg-cyan-600 text-white'
                                : 'bg-slate-900 text-slate-100'
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{message.content}</p>
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <p className="text-slate-500">
                      No messages yet. Start the conversation below.
                    </p>
                  )}
                  {isSending && (streamingPhase !== 'idle' || streamingReply) && (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-2xl border border-slate-800 bg-slate-900 px-4 py-2 text-slate-100">
                        {streamingReply ? (
                          <p className="whitespace-pre-wrap">{streamingReply}</p>
                        ) : (
                          <p className="text-slate-400">Thinking...</p>
                        )}
                        {streamingToolCalls.length > 0 && (
                          <div className="mt-3 space-y-2 text-xs text-slate-300">
                            <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
                              Tool calls
                            </div>
                            {streamingToolCalls.map((call) => (
                              <div
                                key={call.id}
                                className="rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-200"
                              >
                                <div className="text-slate-400">
                                  {call.name}
                                </div>
                                <div className="mt-1 whitespace-pre-wrap text-slate-200">
                                  {call.arguments || '...'}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 grid gap-2">
                  <div className="flex items-end gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 focus-within:border-cyan-500">
                    <textarea
                      className="max-h-[200px] min-h-[44px] w-full flex-1 resize-none bg-transparent text-sm text-slate-100 focus:outline-none"
                      placeholder={
                        canEditBrief
                          ? 'Message...'
                          : 'Select a thread to start chatting.'
                      }
                      value={messageInput}
                      onChange={(event) => setMessageInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault()
                          if (canSendMessage) {
                            handleSendMessage('chat')
                          }
                        }
                      }}
                      disabled={!canEditBrief || isSending}
                      rows={1}
                    />
                    <button
                      className="h-10 rounded-lg bg-cyan-600 px-4 text-sm font-medium text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700"
                      disabled={!canSendMessage}
                      onClick={() => handleSendMessage('chat')}
                    >
                      {isSending ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <button
                      className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={!canSendMessage}
                      onClick={() => handleSendMessage('edit-draft')}
                    >
                      Edit draft
                    </button>
                    <span>Press Enter to send, Shift+Enter for new line.</span>
                  </div>
                  {chatError && (
                    <p className="text-xs text-rose-300">{chatError}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-1 flex-col gap-4 overflow-hidden">
                <div className="flex items-center gap-2">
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
                    Save Brief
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
                  <button
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!canEditBrief || isSending || messages.length === 0}
                    onClick={handleSummarizeBrief}
                  >
                    Summarize to Brief
                  </button>
                </div>

                <div className="grid flex-1 gap-4 overflow-hidden lg:grid-cols-2">
                  <div className="flex flex-col overflow-hidden">
                    <div className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Draft brief
                    </div>
                    <textarea
                      className="mt-3 flex-1 resize-none rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                      placeholder={
                        canEditBrief
                          ? 'Summarize decisions and structure here...'
                          : 'Select a thread to begin.'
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

                  <div className="flex flex-col overflow-hidden">
                    <div className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Saved brief
                    </div>
                    <div className="mt-3 flex-1 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
                      {draftBrief?.content ? (
                        <ReactMarkdown
                          className="space-y-3"
                          components={markdownComponents}
                        >
                          {draftBrief.content}
                        </ReactMarkdown>
                      ) : (
                        <p className="text-slate-500">
                          No saved brief yet. Save the draft to see it here.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                {chatError && (
                  <p className="text-xs text-rose-300">{chatError}</p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
