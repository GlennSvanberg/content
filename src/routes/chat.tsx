
import { convexQuery, useConvexMutation } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import ReactMarkdown from 'react-markdown'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import type { AnchorHTMLAttributes, HTMLAttributes } from 'react'

const CANONICAL_PATH = 'messages/canonical.md'

type MarkdownProps<T extends HTMLElement> = HTMLAttributes<T> & {
  node?: unknown
}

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

const chatMarkdownComponents = {
  h1: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h1 className="text-base font-semibold" {...props} />
  ),
  h2: ({ node, ...props }: MarkdownProps<HTMLHeadingElement>) => (
    <h2 className="text-sm font-semibold" {...props} />
  ),
  p: ({ node, ...props }: MarkdownProps<HTMLParagraphElement>) => (
    <p className="text-sm text-inherit" {...props} />
  ),
  ul: ({ node, ...props }: MarkdownProps<HTMLUListElement>) => (
    <ul className="list-disc space-y-1 pl-5 text-sm text-inherit" {...props} />
  ),
  ol: ({ node, ...props }: MarkdownProps<HTMLOListElement>) => (
    <ol
      className="list-decimal space-y-1 pl-5 text-sm text-inherit"
      {...props}
    />
  ),
  li: ({ node, ...props }: MarkdownProps<HTMLLIElement>) => (
    <li className="text-sm text-inherit" {...props} />
  ),
  a: ({ node, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    node?: unknown
  }) => (
    <a className="underline decoration-amber-200/70 underline-offset-4" {...props} />
  ),
  code: ({ node, ...props }: MarkdownProps<HTMLElement>) => (
    <code
      className="rounded bg-slate-800/70 px-1 py-0.5 text-xs text-inherit"
      {...props}
    />
  ),
  pre: ({ node, ...props }: MarkdownProps<HTMLPreElement>) => (
    <pre
      className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-inherit"
      {...props}
    />
  ),
}

export const Route = createFileRoute('/chat')({
  validateSearch: (search) => ({
    contextId:
      typeof search.contextId === 'string' ? search.contextId : undefined,
    threadId: typeof search.threadId === 'string' ? search.threadId : undefined,
  }),
  component: ChatPage,
})

function ChatPage() {
  const search = Route.useSearch()

  const { data: contexts = [], isPending: contextsPending } = useQuery({
    ...convexQuery(api.contexts.list, {}),
  })

  const [selectedContextId, setSelectedContextId] =
    useState<Id<'contexts'> | null>(null)
  const [selectedThreadId, setSelectedThreadId] =
    useState<Id<'threads'> | null>(null)
  const [newThreadTitle, setNewThreadTitle] = useState('')
  const [isThreadDialogOpen, setIsThreadDialogOpen] = useState(false)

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

  useEffect(() => {
    if (!threads.length) {
      setSelectedThreadId(null)
      return
    }
    if (
      search.threadId &&
      threads.some((thread) => thread._id === search.threadId)
    ) {
      setSelectedThreadId(search.threadId as Id<'threads'>)
      return
    }
    if (!selectedThreadId || !threads.some((t) => t._id === selectedThreadId)) {
      setSelectedThreadId(threads[0]._id)
    }
  }, [threads, selectedThreadId, search.threadId])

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

  const updateToolCallState = (call: {
    id: string
    name: string
    arguments: string
    status: string
  }) => {
    setStreamingToolCalls((prev) => {
      const next = [...prev]
      const index = next.findIndex((item) => item.id === call.id)
      if (index >= 0) {
        next[index] = { ...next[index], ...call }
        return next
      }
      next.push(call)
      return next
    })
  }

  const collectToolCalls = (payload: any) => {
    const toolCalls: Array<{ name: string; arguments: string }> = []
    const outputs = Array.isArray(payload?.output) ? payload.output : []
    for (const item of outputs) {
      if (item?.type === 'function_call' && item.name && item.arguments) {
        toolCalls.push({ name: item.name, arguments: item.arguments })
      }
    }
    return toolCalls
  }

  const collectOutputText = (payload: any) => {
    if (typeof payload?.output_text === 'string') {
      return payload.output_text
    }
    const outputs = Array.isArray(payload?.output) ? payload.output : []
    for (const item of outputs) {
      if (item?.type === 'message' && Array.isArray(item.content)) {
        for (const content of item.content) {
          if (
            content?.type === 'output_text' &&
            typeof content.text === 'string'
          ) {
            return content.text
          }
        }
      }
    }
    return ''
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

  const callApiChatStream = async (args: {
    contextId: string
    threadId: string
    message: string
    history: Array<{ role: 'user' | 'assistant'; content: string }>
    brief: string
    draft: string
  }) => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 65_000)
    let response: Response

    try {
      response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
        signal: controller.signal,
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Network error.'
      throw new Error(message)
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      let message = text || 'Chat request failed.'
      if (text) {
        try {
          const data = JSON.parse(text) as { error?: string }
          if (data.error) message = data.error
        } catch {
          // Ignore parse errors, keep raw text.
        }
      }
      throw new Error(message)
    }

    if (!response.body) {
      throw new Error('Chat stream not available.')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let reply = ''
    let toolCalls: Array<{ name: string; arguments: string }> = []
    let sawDelta = false
    const toolCallMap = new Map<
      string,
      { id: string; name: string; arguments: string }
    >()

    try {
      let result = await reader.read()
      while (!result.done) {
        const value = result.value
        buffer += decoder.decode(value, { stream: true })
        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() ?? ''

        for (const block of blocks) {
          const lines = block.split('\n')
          const dataLines = lines
            .map((line) => line.trim())
            .filter((line) => line.startsWith('data:'))
          if (!dataLines.length) continue
          for (const dataLine of dataLines) {
            const payloadText = dataLine.slice(5).trim()
            if (!payloadText || payloadText === '[DONE]') continue
            let event: any
            try {
              event = JSON.parse(payloadText)
            } catch {
              continue
            }

            if (event?.type === 'response.output_text.delta') {
              const delta = typeof event.delta === 'string' ? event.delta : ''
              if (delta) {
                sawDelta = true
                reply += delta
                setStreamingPhase('responding')
                setStreamingReply((prev) => prev + delta)
              }
            }

            if (event?.type === 'response.output_text.done') {
              if (typeof event.text === 'string') {
                reply = event.text
              }
            }

            if (event?.type === 'response.output_item.added') {
              const item = event?.item
              if (item?.type === 'function_call' && item.name) {
                const id = item.id ?? `tool-${event.output_index ?? '0'}`
                const callArgs =
                  typeof item.arguments === 'string' ? item.arguments : ''
                toolCallMap.set(id, { id, name: item.name, arguments: callArgs })
                updateToolCallState({
                  id,
                  name: item.name,
                  arguments: callArgs,
                  status: 'started',
                })
              }
            }

            if (event?.type === 'response.function_call_arguments.delta') {
              const id = event?.item_id ?? `tool-${event.output_index ?? '0'}`
              const delta = event?.delta ?? ''
              if (!delta) continue
              const existing = toolCallMap.get(id) ?? {
                id,
                name: event?.name ?? 'tool',
                arguments: '',
              }
              const nextArgs = `${existing.arguments}${delta}`
              toolCallMap.set(id, {
                ...existing,
                arguments: nextArgs,
              })
              updateToolCallState({
                id,
                name: existing.name,
                arguments: nextArgs,
                status: 'delta',
              })
            }

            if (event?.type === 'response.function_call_arguments.done') {
              const item = event?.item
              const id =
                item?.id ?? event?.item_id ?? `tool-${event.output_index ?? '0'}`
              const name =
                item?.name ?? toolCallMap.get(id)?.name ?? 'tool'
              const callArgs =
                item?.arguments ?? toolCallMap.get(id)?.arguments ?? ''
              toolCallMap.set(id, { id, name, arguments: callArgs })
              updateToolCallState({
                id,
                name,
                arguments: callArgs,
                status: 'done',
              })
            }

            if (event?.type === 'response.completed') {
              if (!reply) {
                reply = collectOutputText(event?.response)
              }
              toolCalls = collectToolCalls(event?.response)
            }
          }
        }
        result = await reader.read()
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Stream aborted.'
      throw new Error(message)
    } finally {
      clearTimeout(timeoutId)
    }

    if (toolCalls.length === 0 && toolCallMap.size > 0) {
      toolCalls = Array.from(toolCallMap.values()).map((call) => ({
        name: call.name,
        arguments: call.arguments,
      }))
    }

    if (!sawDelta && reply) {
      setStreamingPhase('responding')
      setStreamingReply(reply)
    }

    return { reply, toolCalls }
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

      const result = await withTimeout(
        callApiChatStream({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          message: userMessage,
          history,
          brief: draftBrief?.content ?? '',
          draft: artifact?.content ?? '',
        }),
        65_000,
        'Chat request',
      )

      if (result.reply.trim()) {
        setStreamingReply(result.reply)
        setStreamingPhase('responding')
        await sendMessage({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          role: 'assistant',
          content: result.reply.trim(),
        })
      }

      if (result.toolCalls.length) {
        await applyToolCalls(result.toolCalls)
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

      const result = await withTimeout(
        callApiChatStream({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          message: instruction,
          history,
          brief: draftBrief?.content ?? '',
          draft: artifact?.content ?? '',
        }),
        65_000,
        'Summarize request',
      )

      if (result.reply.trim()) {
        setStreamingReply(result.reply)
        setStreamingPhase('responding')
        await sendMessage({
          contextId: selectedContextId,
          threadId: selectedThreadId,
          role: 'assistant',
          content: result.reply.trim(),
        })
      }

      if (result.toolCalls.length) {
        await applyToolCalls(result.toolCalls)
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to summarize.'
      setChatError(message)
    } finally {
      setIsSending(false)
      setStreamingPhase('idle')
    }
  }

  if (!contextsPending && contexts.length === 0) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100">
        <div className="relative min-h-screen overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(45,212,191,0.2),transparent_55%),radial-gradient(circle_at_20%_30%,_rgba(251,191,36,0.15),transparent_45%),radial-gradient(circle_at_80%_60%,_rgba(14,116,144,0.2),transparent_55%)]" />
          <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 text-center">
            <p className="text-xs uppercase tracking-[0.4em] text-amber-300">
              Chat Studio
            </p>
            <h1 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">
              Start by creating a context
            </h1>
            <p className="mt-3 text-sm text-slate-300">
              Contexts keep each conversation focused. Head to contexts to set
              one up, then return here to chat.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center justify-center rounded-full border border-amber-400/50 px-6 py-2 text-sm font-semibold text-amber-200 transition hover:border-amber-300 hover:text-amber-100"
            >
              Go to contexts
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="h-screen overflow-hidden bg-slate-950 text-slate-100">
      <div className="relative h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(45,212,191,0.2),transparent_55%),radial-gradient(circle_at_20%_30%,_rgba(251,191,36,0.15),transparent_45%),radial-gradient(circle_at_80%_60%,_rgba(14,116,144,0.2),transparent_55%)]" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <section className="flex min-h-0 flex-1 flex-col">
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {threads.length ? (
                <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1">
                  {threads.map((thread) => {
                    const isActive = thread._id === selectedThreadId
                    return (
                      <button
                        key={thread._id}
                        className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                          isActive
                            ? 'border-amber-300 bg-amber-500 text-slate-950'
                            : 'border-slate-700 text-slate-200 hover:border-amber-300/60'
                        }`}
                        onClick={() => setSelectedThreadId(thread._id)}
                      >
                        {thread.title}
                      </button>
                    )
                  })}
                </div>
              ) : threadsPending ? (
                <p className="text-sm text-slate-500">Loading threads...</p>
              ) : (
                <p className="text-sm text-slate-500">
                  No threads yet. Start a new conversation.
                </p>
              )}
              <button
                className="rounded-full border border-amber-300/50 px-4 py-1.5 text-xs font-semibold text-amber-200 transition hover:border-amber-300"
                disabled={!canCreateThread}
                onClick={() => setIsThreadDialogOpen(true)}
              >
                New chat
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-400 sm:ml-auto">
                <span>Frozen: {frozenBrief ? 'Ready' : 'Not yet'}</span>
                {frozenTimestamp && <span>{frozenTimestamp}</span>}
              </div>
              {threadsFetching && (
                <span className="text-xs text-slate-500">Refreshing...</span>
              )}
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-white">
                    Conversation
                  </h3>
                </div>
                <p className="text-xs text-slate-400">
                  {selectedThread
                    ? selectedThread.title
                    : 'Choose a thread to start chatting.'}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  chatTab === 'chat'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
                onClick={() => setChatTab('chat')}
              >
                Chat
              </button>
              <button
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  chatTab === 'brief'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
                onClick={() => setChatTab('brief')}
              >
                Brief
              </button>
              {latestRun && latestRun.status === 'failed' && latestRun.error && (
                <span className="text-xs text-rose-300">
                  {latestRun.error}
                </span>
              )}
            </div>

            {chatTab === 'chat' ? (
              <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden">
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
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-950 text-slate-100'
                              }`}
                            >
                              <div className="space-y-2">
                                <ReactMarkdown
                                  components={chatMarkdownComponents}
                                >
                                  {message.content}
                                </ReactMarkdown>
                              </div>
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
                        <div className="max-w-[85%] rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2 text-slate-100">
                          {streamingReply ? (
                            <div className="space-y-2">
                              <ReactMarkdown
                                components={chatMarkdownComponents}
                              >
                                {streamingReply}
                              </ReactMarkdown>
                            </div>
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
                                  className="rounded-lg border border-slate-800 bg-slate-900 p-2 font-mono text-[11px] text-slate-200"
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
                  <div className="flex items-end gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 px-3 py-2 focus-within:border-amber-400">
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
                      className="h-10 rounded-full bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                      disabled={!canSendMessage}
                      onClick={() => handleSendMessage('chat')}
                    >
                      {isSending ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <button
                      className="rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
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
              <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
                <div className="flex items-center gap-2">
                  <button
                    className="rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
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
                    className="rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700"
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
                    className="rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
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
                      className="mt-3 flex-1 resize-none rounded-2xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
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
                    <div className="mt-3 flex-1 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-100">
                      {draftBrief?.content ? (
                        <div className="space-y-3">
                          <ReactMarkdown components={markdownComponents}>
                            {draftBrief.content}
                          </ReactMarkdown>
                        </div>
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
          {isThreadDialogOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 py-6">
              <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-amber-200">
                      New chat
                    </p>
                    <h3 className="mt-2 text-lg font-semibold text-white">
                      Start a fresh thread
                    </h3>
                    <p className="mt-2 text-sm text-slate-300">
                      Give this conversation a short name so it is easy to find
                      later.
                    </p>
                  </div>
                  <button
                    className="rounded-full border border-slate-800 px-3 py-1 text-xs text-slate-300 hover:border-slate-600"
                    onClick={() => setIsThreadDialogOpen(false)}
                  >
                    Close
                  </button>
                </div>
                <div className="mt-6 grid gap-3">
                  <input
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 focus:border-amber-300 focus:outline-none"
                    placeholder="Thread title"
                    value={newThreadTitle}
                    onChange={(event) => setNewThreadTitle(event.target.value)}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      className="rounded-full bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                      disabled={!canCreateThread || !newThreadTitle.trim()}
                      onClick={async () => {
                        if (!selectedContextId) return
                        const id = await createThread({
                          contextId: selectedContextId,
                          title: newThreadTitle.trim(),
                        })
                        setNewThreadTitle('')
                        setSelectedThreadId(id)
                        setIsThreadDialogOpen(false)
                      }}
                    >
                      Create thread
                    </button>
                    <button
                      className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-slate-500"
                      onClick={() => setIsThreadDialogOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          </section>
        </div>
      </div>
    </main>
  )
}
