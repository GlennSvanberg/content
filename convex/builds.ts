import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

const DEFAULT_PATH = 'messages/canonical.md'

const buildCanonicalMessage = (brief: string, feedback: Array<string>) => {
  const trimmed = brief.trim()
  if (!trimmed) {
    return '# Canonical Message\n\n(No context brief provided yet.)\n'
  }

  const cleanFeedback = feedback.map((note) => note.trim()).filter(Boolean)
  if (cleanFeedback.length === 0) {
    return `# Canonical Message\n\n${trimmed}\n`
  }

  const feedbackBlock = cleanFeedback.map((note) => `- ${note}`).join('\n')
  return `# Canonical Message\n\n${trimmed}\n\n## Applied feedback\n\n${feedbackBlock}\n`
}

export const runCanonicalMessage = mutation({
  args: {
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    path: v.optional(v.string()),
    feedback: v.optional(v.array(v.string())),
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

      const content = buildCanonicalMessage(
        frozenBrief.content,
        args.feedback ?? [],
      )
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

export const runArtifactFromContent = mutation({
  args: {
    contextId: v.id('contexts'),
    threadIds: v.array(v.id('threads')),
    contextBriefIds: v.array(v.id('contextBriefs')),
    type: v.union(
      v.literal('tweet'),
      v.literal('linkedinPost'),
      v.literal('article'),
      v.literal('podcast'),
    ),
    path: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }

    const threadIds = Array.from(new Set(args.threadIds))
    if (threadIds.length === 0) {
      throw new Error('At least one thread is required.')
    }

    for (const threadId of threadIds) {
      const thread = await ctx.db.get(threadId)
      if (!thread || thread.userId !== userId) {
        throw new Error('Thread not found.')
      }
      if (thread.contextId !== args.contextId) {
        throw new Error('Thread does not belong to this context.')
      }
    }

    const content = args.content.trim()
    if (!content) {
      throw new Error('Content is required.')
    }

    const now = Date.now()
    const runId = await ctx.db.insert('runs', {
      userId,
      contextId: args.contextId,
      threadId: threadIds[0],
      threadIds,
      contextBriefId: args.contextBriefIds[0] ?? undefined,
      contextBriefIds: args.contextBriefIds.length ? args.contextBriefIds : undefined,
      artifactType: args.type,
      status: 'running',
      outputVersionIds: [],
      createdAt: now,
    })

    try {
      const existingArtifact = await ctx.db
        .query('artifacts')
        .withIndex('by_user_context_path', (q) =>
          q.eq('userId', userId).eq('contextId', args.contextId).eq('path', args.path),
        )
        .first()

      if (existingArtifact && existingArtifact.type !== args.type) {
        throw new Error('Artifact type mismatch for this path.')
      }

      const artifactId =
        existingArtifact?._id ??
        (await ctx.db.insert('artifacts', {
          userId,
          contextId: args.contextId,
          type: args.type,
          path: args.path,
          createdAt: now,
          updatedAt: now,
        }))

      const versionId = await ctx.db.insert('artifactVersions', {
        userId,
        artifactId,
        contextId: args.contextId,
        runId,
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

      return { runId, artifactId, versionId }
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
