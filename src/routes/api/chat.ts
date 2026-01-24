import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../../convex/_generated/api'

type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

type ChatRequest = {
  contextId: string
  threadId: string
  message: string
  history?: Array<ChatMessage>
  brief?: string
  draft?: string
}

type ToolCall = {
  name: string
  arguments: string
}

type ChatResponse = {
  reply: string
  toolCalls: Array<ToolCall>
}

const getConvexUrl = () =>
  process.env.VITE_CONVEX_URL ?? process.env.CONVEX_URL ?? ''

const getOpenAiKey = () => process.env.OPENAI_API_KEY ?? ''
const getOpenAiModel = () => process.env.OPENAI_MODEL ?? 'gpt-5.2'
const OPENAI_TIMEOUT_MS = 60_000

const buildSystemPrompt = (brief?: string, draft?: string) => {
  const base = [
    'You are a writing partner helping the user clarify an idea.',
    'Ask concise questions, propose structure, and help refine the brief.',
    'Do not produce the final article unless the user explicitly asks.',
    'When the user asks to update the context brief, call the tool.',
    'When the user asks to edit the draft article, call the tool.',
  ]

  if (brief && brief.trim()) {
    base.push('Current context brief:')
    base.push(brief.trim())
  }

  if (draft && draft.trim()) {
    base.push('Current draft article:')
    base.push(draft.trim())
  }

  return base.join('\n')
}

const parseResponse = (payload: any): ChatResponse => {
  const reply = typeof payload.output_text === 'string' ? payload.output_text : ''
  const toolCalls: Array<ToolCall> = []

  const outputs = Array.isArray(payload.output) ? payload.output : []
  for (const item of outputs) {
    if (item?.type === 'function_call' && item.name && item.arguments) {
      toolCalls.push({ name: item.name, arguments: item.arguments })
    }
    if (item?.type === 'message' && Array.isArray(item.content)) {
      for (const content of item.content) {
        if (content?.type === 'output_text' && typeof content.text === 'string') {
          return { reply: content.text, toolCalls }
        }
      }
    }
  }

  return { reply, toolCalls }
}

const encodeLine = (payload: object) => `${JSON.stringify(payload)}\n`

const collectToolCalls = (payload: any) => {
  const toolCalls: Array<ToolCall> = []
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
        if (content?.type === 'output_text' && typeof content.text === 'string') {
          return content.text
        }
      }
    }
  }
  return ''
}

export const Route = createFileRoute('/api/chat')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const convexUrl = getConvexUrl()
        if (!convexUrl) {
          console.error('[api/chat] Missing Convex URL (VITE_CONVEX_URL / CONVEX_URL).')
          return json({ error: 'Missing Convex URL configuration.' }, { status: 500 })
        }

        const apiKey = getOpenAiKey()
        if (!apiKey) {
          console.error('[api/chat] Missing OpenAI API key (OPENAI_API_KEY).')
          return json({ error: 'Missing OpenAI API key.' }, { status: 500 })
        }

        const model = getOpenAiModel()

        const payload = (await request.json()) as Partial<ChatRequest>
        if (!payload.contextId || !payload.threadId || !payload.message) {
          return json(
            { error: 'contextId, threadId, and message are required.' },
            { status: 400 },
          )
        }

        const client = new ConvexHttpClient(convexUrl)
        let history: Array<any> = []
        try {
          history =
            payload.history ??
            (await client.query(api.messages.listByThread, {
              threadId: payload.threadId as any,
            }))
        } catch (error) {
          console.error('[api/chat] Convex query failed (messages.listByThread).', error)
          return json(
            {
              error:
                'Convex query failed while loading chat history. Check VITE_CONVEX_URL and that `npx convex dev` is running for your deployment.',
            },
            { status: 500 },
          )
        }

        const input = [
          {
            role: 'system',
            content: [
              {
                type: 'input_text',
                text: buildSystemPrompt(payload.brief, payload.draft),
              },
            ],
          },
          ...history.map((message) => ({
            role: message.role,
            content: [{ type: 'input_text', text: message.content }],
          })),
          {
            role: 'user',
            content: [{ type: 'input_text', text: payload.message }],
          },
        ]

        let response: Response
        try {
          const controller = new AbortController()
          const timeoutId = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS)
          response = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              input,
              stream: true,
              tools: [
                {
                  type: 'function',
                  name: 'update_context_brief',
                  description:
                    'Update the context brief when the user asks to refine it.',
                  parameters: {
                    type: 'object',
                    properties: {
                      content: {
                        type: 'string',
                        description: 'The new brief content.',
                      },
                      mode: {
                        type: 'string',
                        enum: ['replace', 'append'],
                        description:
                          'Replace the existing brief or append to it.',
                      },
                    },
                    required: ['content'],
                  },
                },
                {
                  type: 'function',
                  name: 'update_canonical_message',
                  description:
                    'Replace the draft article with an updated version.',
                  parameters: {
                    type: 'object',
                    properties: {
                      content: {
                        type: 'string',
                        description: 'The full updated article draft.',
                      },
                    },
                    required: ['content'],
                  },
                },
              ],
            }),
            signal: controller.signal,
          })
          clearTimeout(timeoutId)
        } catch (error) {
          console.error('[api/chat] OpenAI fetch failed.', error)
          const message =
            error instanceof Error ? error.message : 'Unknown network error.'
          return json(
            {
              error:
                `OpenAI request failed (network/timeout): ${message}\n` +
                `Verify internet access to api.openai.com and OPENAI_API_KEY is set.`,
            },
            { status: 500 },
          )
        }

        if (!response.ok) {
          const errorText = await response.text()
          console.error('[api/chat] OpenAI responded non-OK.', errorText)
          return json(
            { error: `OpenAI request failed: ${errorText}` },
            { status: 500 },
          )
        }

        if (!response.body) {
          return json({ error: 'OpenAI stream not available.' }, { status: 500 })
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        const encoder = new TextEncoder()
        let buffer = ''
        let fullReply = ''
        let toolCalls: Array<ToolCall> = []
        const toolCallMap = new Map<
          string,
          { id: string; name: string; arguments: string }
        >()

        const stream = new ReadableStream({
          async pull(controller) {
            let done: boolean
            let value: Uint8Array | undefined
            try {
              const result = await reader.read()
              done = result.done
              value = result.value
            } catch (error) {
              const message =
                error instanceof Error ? error.message : 'Unknown stream error.'
              console.error('[api/chat] OpenAI stream read failed.', error)
              controller.enqueue(
                encoder.encode(
                  encodeLine({
                    type: 'error',
                    error: `OpenAI stream failed: ${message}`,
                  }),
                ),
              )
              controller.enqueue(
                encoder.encode(
                  encodeLine({ type: 'done', reply: fullReply, toolCalls }),
                ),
              )
              controller.close()
              return
            }
            if (done) {
              controller.enqueue(
                encoder.encode(
                  encodeLine({ type: 'done', reply: fullReply, toolCalls }),
                ),
              )
              controller.close()
              return
            }

            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() ?? ''

            for (const raw of lines) {
              const line = raw.trim()
              if (!line.startsWith('data:')) continue
              const payloadText = line.slice(5).trim()
              if (!payloadText || payloadText === '[DONE]') continue

              try {
                const event = JSON.parse(payloadText)
                const eventType = event?.type

                if (eventType === 'response.output_text.delta') {
                  const delta = event?.delta ?? ''
                  if (delta) {
                    fullReply += delta
                    controller.enqueue(
                      encoder.encode(encodeLine({ type: 'delta', text: delta })),
                    )
                  }
                }

                if (eventType === 'response.output_text.done') {
                  if (typeof event?.text === 'string') {
                    fullReply = event.text
                  }
                }

                if (eventType === 'response.output_item.added') {
                  const item = event?.item
                  if (item?.type === 'function_call' && item.name) {
                    const id = item.id ?? `tool-${event.output_index ?? '0'}`
                    const args =
                      typeof item.arguments === 'string' ? item.arguments : ''
                    toolCallMap.set(id, {
                      id,
                      name: item.name,
                      arguments: args,
                    })
                    controller.enqueue(
                      encoder.encode(
                        encodeLine({
                          type: 'tool_call',
                          status: 'started',
                          id,
                          name: item.name,
                          arguments: args,
                        }),
                      ),
                    )
                  }
                }

                if (eventType === 'response.function_call_arguments.delta') {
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
                  controller.enqueue(
                    encoder.encode(
                      encodeLine({
                        type: 'tool_call',
                        status: 'delta',
                        id,
                        name: existing.name,
                        arguments: nextArgs,
                      }),
                    ),
                  )
                }

                if (eventType === 'response.function_call_arguments.done') {
                  const item = event?.item
                  const id =
                    item?.id ?? event?.item_id ?? `tool-${event.output_index ?? '0'}`
                  const name =
                    item?.name ?? toolCallMap.get(id)?.name ?? 'tool'
                  const args =
                    item?.arguments ?? toolCallMap.get(id)?.arguments ?? ''
                  toolCallMap.set(id, { id, name, arguments: args })
                  controller.enqueue(
                    encoder.encode(
                      encodeLine({
                        type: 'tool_call',
                        status: 'done',
                        id,
                        name,
                        arguments: args,
                      }),
                    ),
                  )
                }

                if (eventType === 'response.completed') {
                  if (!fullReply) {
                    fullReply = collectOutputText(event?.response)
                  }
                  toolCalls = collectToolCalls(event?.response)
                }
              } catch {
                continue
              }
            }
          },
        })

        return new Response(stream, {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-cache',
          },
        })
      },
    },
  },
})
