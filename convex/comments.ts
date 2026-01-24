import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

export const listByVersion = query({
  args: {
    versionId: v.id('artifactVersions'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const version = await ctx.db.get(args.versionId)
    if (!version || version.userId !== userId) {
      return []
    }

    return await ctx.db
      .query('comments')
      .withIndex('by_user_version_createdAt', (q) =>
        q.eq('userId', userId).eq('versionId', args.versionId),
      )
      .order('desc')
      .collect()
  },
})

export const create = mutation({
  args: {
    artifactId: v.id('artifacts'),
    versionId: v.id('artifactVersions'),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const artifact = await ctx.db.get(args.artifactId)
    if (!artifact || artifact.userId !== userId) {
      throw new Error('Artifact not found.')
    }

    const version = await ctx.db.get(args.versionId)
    if (!version || version.userId !== userId) {
      throw new Error('Version not found.')
    }
    if (version.artifactId !== args.artifactId) {
      throw new Error('Version does not belong to artifact.')
    }

    const content = args.content.trim()
    if (!content) {
      throw new Error('Comment is required.')
    }

    const now = Date.now()
    const commentId = await ctx.db.insert('comments', {
      userId,
      contextId: artifact.contextId,
      artifactId: args.artifactId,
      versionId: args.versionId,
      content,
      createdAt: now,
    })

    return commentId
  },
})
