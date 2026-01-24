import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../../convex/_generated/api'

type BuildRequest = {
  contextId: string
  threadIds: Array<string>
  artifactType: string
}

const getConvexUrl = () =>
  process.env.VITE_CONVEX_URL ?? process.env.CONVEX_URL ?? ''
const getOpenAiKey = () => process.env.OPENAI_API_KEY ?? ''
const getOpenAiModel = () => process.env.OPENAI_MODEL ?? 'gpt-5.2'

const artifactConfigs = {
  tweet: {
    path: 'artifacts/tweet.md',
    prompt:
      'Write a single tweet under 280 characters. Keep it punchy and specific. Include at most 2 hashtags.',
  },
  linkedinPost: {
    path: 'artifacts/linkedin-post.md',
    prompt:
      'Write a LinkedIn post with a strong opener, 3-5 short paragraphs, and a closing CTA.',
  },
  article: {
    path: 'artifacts/article.md',
    prompt:
      'Write a short article with a title, a brief intro, 2-4 sections with headings, and a bullet summary at the end.',
  },
  podcast: {
    path: 'artifacts/podcast.md',
    prompt:
      'Write a podcast outline with a title, hook, segment bullets, and outro. Include a suggested duration.',
  },
} as const

type ArtifactType = keyof typeof artifactConfigs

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

export const Route = createFileRoute('/api/build')({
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

        const payload = (await request.json()) as Partial<BuildRequest>
        if (
          !payload.contextId ||
          !Array.isArray(payload.threadIds) ||
          payload.threadIds.length === 0 ||
          !payload.artifactType
        ) {
          return json(
            { error: 'contextId, threadIds, and artifactType are required.' },
            { status: 400 },
          )
        }

        const apiKey = getOpenAiKey()
        if (!apiKey) {
          return json({ error: 'Missing OpenAI API key.' }, { status: 500 })
        }

        if (!Object.prototype.hasOwnProperty.call(artifactConfigs, payload.artifactType)) {
          return json({ error: 'Unsupported artifact type.' }, { status: 400 })
        }
        const artifactType = payload.artifactType as ArtifactType
        const config = artifactConfigs[artifactType]

        const client = new ConvexHttpClient(convexUrl)
        const briefs = await client.query(
          api.contextBriefs.getLatestByThreadsAny,
          {
            contextId: payload.contextId as any,
            threadIds: payload.threadIds as any,
          },
        )

        const combinedBrief = briefs
          .map(
            (brief: {
              threadTitle: string
              content: string
              status: 'available' | 'missing'
            }) => {
              const body = brief.content.trim()
              const fallback = '(No brief yet.)'
              return [`Thread: ${brief.threadTitle}`, body || fallback].join('\n')
            },
          )
          .join('\n\n---\n\n')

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
                  content:
                    'You are a content editor generating publish-ready outputs. Output markdown only.',
                },
                {
                  role: 'user',
                  content: [
                    `Artifact type: ${artifactType}`,
                    config.prompt,
                    'Context briefs:',
                    combinedBrief,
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

        const result = await client.mutation(api.builds.runArtifactFromContent, {
          contextId: payload.contextId as any,
          threadIds: payload.threadIds as any,
          contextBriefIds: briefs
            .map((brief: any) => brief.briefId)
            .filter(Boolean),
          type: artifactType as any,
          path: config.path,
          content,
        })

        return json({ ...result, path: config.path })
      },
    },
  },
})
