import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../../convex/_generated/api'

type DistributeRequest = {
  contextId: string
  sourceArtifactId: string
  sourceVersionId: string
  channel: string
}

const getConvexUrl = () =>
  process.env.VITE_CONVEX_URL ?? process.env.CONVEX_URL ?? ''

const getOpenAiKey = () => process.env.OPENAI_API_KEY ?? ''
const getOpenAiModel = () => process.env.OPENAI_MODEL ?? 'gpt-5.2'

const channelGuidance: Record<string, string> = {
  slack:
    'Write a concise Slack update with a short intro and bullet highlights.',
  email:
    'Write a short email update with a subject line, greeting, and clear next step.',
  linkedin:
    'Write a LinkedIn post with a strong opener, 3-5 short paragraphs, and a closing CTA.',
  blog:
    'Write a short blog teaser with a headline, 2-3 paragraphs, and a closing line.',
}

const extractOutputText = (payload: any) => {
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

export const Route = createFileRoute('/api/distribute')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const convexUrl = getConvexUrl()
        if (!convexUrl) {
          return json(
            { error: 'Missing Convex URL configuration.' },
            { status: 500 },
          )
        }

        const apiKey = getOpenAiKey()
        if (!apiKey) {
          return json({ error: 'Missing OpenAI API key.' }, { status: 500 })
        }

        let payload: Partial<DistributeRequest>
        try {
          payload = (await request.json()) as Partial<DistributeRequest>
        } catch {
          return json({ error: 'Invalid JSON body.' }, { status: 400 })
        }

        if (
          !payload.contextId ||
          !payload.sourceArtifactId ||
          !payload.sourceVersionId ||
          !payload.channel
        ) {
          return json(
            {
              error:
                'contextId, sourceArtifactId, sourceVersionId, and channel are required.',
            },
            { status: 400 },
          )
        }

        const client = new ConvexHttpClient(convexUrl)
        const sourceVersion = await client.query(
          api.artifactVersions.getById,
          {
            versionId: payload.sourceVersionId as any,
          },
        )

        if (!sourceVersion) {
          return json({ error: 'Source version not found.' }, { status: 404 })
        }
        if (sourceVersion.artifactId !== payload.sourceArtifactId) {
          return json(
            { error: 'Source version does not match artifact.' },
            { status: 400 },
          )
        }

        const channelKey = payload.channel.trim().toLowerCase()
        const guidance =
          channelGuidance[channelKey] ??
          `Write a channel-ready variant for ${payload.channel}.`

        const model = getOpenAiModel()

        let response: Response
        try {
          response = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              input: [
                {
                  role: 'system',
                  content: [
                    'You are a content editor producing distribution variants.',
                    'Preserve facts and tone from the canonical message.',
                    'Output markdown only.',
                  ].join(' '),
                },
                {
                  role: 'user',
                  content: [
                    `Channel: ${payload.channel}`,
                    guidance,
                    'Canonical message:',
                    sourceVersion.content,
                  ].join('\n'),
                },
              ],
            }),
          })
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Network error.'
          return json(
            { error: `OpenAI request failed: ${message}` },
            { status: 500 },
          )
        }

        if (!response.ok) {
          const text = await response.text().catch(() => '')
          return json(
            { error: text || 'OpenAI request failed.' },
            { status: 500 },
          )
        }

        const body = await response.json()
        const content = extractOutputText(body)
        if (!content.trim()) {
          return json(
            { error: 'OpenAI returned empty content.' },
            { status: 500 },
          )
        }

        const result = await client.mutation(api.variants.upsertVariant, {
          contextId: payload.contextId as any,
          sourceArtifactId: payload.sourceArtifactId as any,
          sourceVersionId: payload.sourceVersionId as any,
          channel: payload.channel,
          content,
        })

        return json(result)
      },
    },
  },
})
