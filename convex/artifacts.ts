import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

export const getLatestByPath = query({
  args: {
    contextId: v.id('contexts'),
    path: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      return null
    }

    const artifact = await ctx.db
      .query('artifacts')
      .withIndex('by_user_context_path', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId).eq('path', args.path),
      )
      .first()

    if (!artifact) {
      return null
    }

    if (!artifact.latestVersionId) {
      return null
    }

    const version = await ctx.db.get(artifact.latestVersionId)
    if (!version) {
      return null
    }
    if (version.artifactId !== artifact._id) {
      return null
    }
    if (version.userId !== userId) {
      return null
    }

    return {
      artifactId: artifact._id,
      path: artifact.path,
      type: artifact.type,
      updatedAt: artifact.updatedAt,
      content: version.content,
      versionId: version._id,
      createdAt: version.createdAt,
    }
  },
})

export const listByContext = query({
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
      .query('artifacts')
      .withIndex('by_user_context_path', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId),
      )
      .collect()
  },
})

export const upsertByPath = mutation({
  args: {
    contextId: v.id('contexts'),
    path: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }

    const content = args.content.trim()
    if (!content) {
      throw new Error('Content is required.')
    }

    const existingArtifact = await ctx.db
      .query('artifacts')
      .withIndex('by_user_context_path', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId).eq('path', args.path),
      )
      .first()

    const now = Date.now()
    const artifactId =
      existingArtifact?._id ??
      (await ctx.db.insert('artifacts', {
        userId,
        contextId: args.contextId,
        type: 'message',
        path: args.path,
        createdAt: now,
        updatedAt: now,
      }))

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

    return { artifactId, versionId }
  },
})
