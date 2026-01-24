import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

const DEFAULT_PATH = 'messages/canonical.md'

const buildCanonicalMessage = (brief: string) => {
  const trimmed = brief.trim()
  if (!trimmed) {
    return '# Canonical Message\n\n(No context brief provided yet.)\n'
  }
  return `# Canonical Message\n\n${trimmed}\n`
}

export const runCanonicalMessage = mutation({
  args: {
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    path: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId || thread.contextId !== args.contextId) {
      throw new Error('Thread not found.')
    }

    const path = args.path?.trim() || DEFAULT_PATH
    const frozenBrief = await ctx.db
      .query('contextBriefs')
      .withIndex('by_user_thread_status_createdAt', (q) =>
        q
          .eq('userId', userId)
          .eq('threadId', args.threadId)
          .eq('status', 'frozen'),
      )
      .order('desc')
      .first()

    if (!frozenBrief) {
      throw new Error('No frozen context brief found.')
    }

    const now = Date.now()
    const runId = await ctx.db.insert('runs', {
      userId,
      contextId: args.contextId,
      threadId: args.threadId,
      contextBriefId: frozenBrief._id,
      status: 'running',
      outputVersionIds: [],
      createdAt: now,
    })

    try {
      const existingArtifact = await ctx.db
        .query('artifacts')
        .withIndex('by_user_context_path', (q) =>
          q
            .eq('userId', userId)
            .eq('contextId', args.contextId)
            .eq('path', path),
        )
        .first()

      const artifactId =
        existingArtifact?._id ??
        (await ctx.db.insert('artifacts', {
          userId,
          contextId: args.contextId,
          type: 'message',
          path,
          createdAt: now,
          updatedAt: now,
        }))

      const content = buildCanonicalMessage(frozenBrief.content)
      const versionId = await ctx.db.insert('artifactVersions', {
        userId,
        artifactId,
        contextId: args.contextId,
        content,
        createdAt: now,
      })

      await ctx.db.patch(artifactId, {
        latestVersionId: versionId,
        updatedAt: now,
      })

      await ctx.db.patch(runId, {
        status: 'succeeded',
        outputVersionIds: [versionId],
      })

      await ctx.db.patch(versionId, {
        runId,
      })

      return {
        runId,
        versionId,
        artifactId,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Build failed.'
      await ctx.db.patch(runId, {
        status: 'failed',
        error: message,
      })
      throw error
    }
  },
})

export const listRunsByContext = query({
  args: {
    contextId: v.id('contexts'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      return []
    }

    return await ctx.db
      .query('runs')
      .withIndex('by_user_context_createdAt', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId),
      )
      .order('desc')
      .collect()
  },
})

export const listRunsByThread = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId) {
      return []
    }

    return await ctx.db
      .query('runs')
      .withIndex('by_user_thread_createdAt', (q) =>
        q.eq('userId', userId).eq('threadId', args.threadId),
      )
      .order('desc')
      .collect()
  },
})
