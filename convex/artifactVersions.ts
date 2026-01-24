import { v } from 'convex/values'
import { query } from './_generated/server'
import { getUserId } from './lib/identity'

export const listByArtifact = query({
  args: {
    artifactId: v.id('artifacts'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const artifact = await ctx.db.get(args.artifactId)
    if (!artifact || artifact.userId !== userId) {
      return []
    }

    return await ctx.db
      .query('artifactVersions')
      .withIndex('by_user_artifact', (q) =>
        q.eq('userId', userId).eq('artifactId', args.artifactId),
      )
      .collect()
  },
})

export const getById = query({
  args: {
    versionId: v.id('artifactVersions'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const version = await ctx.db.get(args.versionId)
    if (!version || version.userId !== userId) {
      return null
    }

    return version
  },
})
