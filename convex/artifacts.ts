import { v } from 'convex/values'
import { query } from './_generated/server'

export const getLatestByPath = query({
  args: {
    contextId: v.id('contexts'),
    path: v.string(),
  },
  handler: async (ctx, args) => {
    const artifact = await ctx.db
      .query('artifacts')
      .withIndex('by_context_path', (q) =>
        q.eq('contextId', args.contextId).eq('path', args.path),
      )
      .first()

    if (!artifact?.latestVersionId) {
      return null
    }

    const version = await ctx.db.get(artifact.latestVersionId)
    if (!version) {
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
