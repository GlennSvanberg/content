import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../../convex/_generated/api'

type BuildRequest = {
  contextId: string
  threadId: string
  path?: string
}

const getConvexUrl = () =>
  process.env.VITE_CONVEX_URL ?? process.env.CONVEX_URL ?? ''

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
        if (!payload.contextId || !payload.threadId) {
          return json(
            { error: 'contextId and threadId are required.' },
            { status: 400 },
          )
        }

        const client = new ConvexHttpClient(convexUrl)
        const result = await client.mutation(api.builds.runCanonicalMessage, {
          contextId: payload.contextId as any,
          threadId: payload.threadId as any,
          path: payload.path,
        })

        return json(result)
      },
    },
  },
})
