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

export const Route = createFileRoute('/api/chat')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        console.info('[api/chat] POST request received.')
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

        let payload: Partial<ChatRequest>
        try {
          payload = (await request.json()) as Partial<ChatRequest>
        } catch (error) {
          console.error('[api/chat] Invalid JSON body.', error)
          return json({ error: 'Invalid JSON body.' }, { status: 400 })
        }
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
            content: buildSystemPrompt(payload.brief, payload.draft),
          },
          ...history.map((message) => ({
            role: message.role,
            content: message.content,
          })),
          {
            role: 'user',
            content: payload.message,
          },
        ]

        let response: Response
        try {
          const controller = new AbortController()
          const timeoutId = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS)
          console.info('[api/chat] OpenAI request starting.')
          response = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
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
        console.info('[api/chat] OpenAI response OK. Streaming.')

        if (!response.body) {
          return json({ error: 'OpenAI stream not available.' }, { status: 500 })
        }
        return new Response(response.body, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          },
        })
      },
    },
  },
})
