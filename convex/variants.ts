import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

const normalizeChannel = (channel: string) => {
  const cleaned = channel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return cleaned.replace(/^-+|-+$/g, '')
}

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
      .withIndex('by_user_context_type', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId).eq('type', 'variant'),
      )
      .collect()
  },
})

export const listBySourceWithLatest = query({
  args: {
    sourceArtifactId: v.id('artifacts'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const sourceArtifact = await ctx.db.get(args.sourceArtifactId)
    if (!sourceArtifact || sourceArtifact.userId !== userId) {
      return []
    }

    const variants = await ctx.db
      .query('artifacts')
      .withIndex('by_user_source_createdAt', (q) =>
        q.eq('userId', userId).eq('sourceArtifactId', args.sourceArtifactId),
      )
      .order('desc')
      .collect()

    const results = await Promise.all(
      variants.map(async (variant) => {
        if (!variant.latestVersionId) {
          return {
            artifactId: variant._id,
            path: variant.path,
            channel: variant.channel ?? null,
            updatedAt: variant.updatedAt,
            content: null,
            versionId: null,
            sourceVersionId: null,
          }
        }

        const version = await ctx.db.get(variant.latestVersionId)
        if (!version || version.userId !== userId) {
          return {
            artifactId: variant._id,
            path: variant.path,
            channel: variant.channel ?? null,
            updatedAt: variant.updatedAt,
            content: null,
            versionId: null,
            sourceVersionId: null,
          }
        }

        return {
          artifactId: variant._id,
          path: variant.path,
          channel: variant.channel ?? null,
          updatedAt: variant.updatedAt,
          content: version.content,
          versionId: version._id,
          sourceVersionId: version.sourceVersionId ?? null,
        }
      }),
    )

    return results
  },
})

export const upsertVariant = mutation({
  args: {
    contextId: v.id('contexts'),
    sourceArtifactId: v.id('artifacts'),
    sourceVersionId: v.optional(v.id('artifactVersions')),
    channel: v.string(),
    path: v.optional(v.string()),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }

    const sourceArtifact = await ctx.db.get(args.sourceArtifactId)
    if (!sourceArtifact || sourceArtifact.userId !== userId) {
      throw new Error('Source artifact not found.')
    }
    if (sourceArtifact.contextId !== args.contextId) {
      throw new Error('Source artifact is not in this context.')
    }

    const channel = normalizeChannel(args.channel)
    if (!channel) {
      throw new Error('Channel is required.')
    }

    const content = args.content.trim()
    if (!content) {
      throw new Error('Content is required.')
    }

    const path =
      args.path?.trim() || `messages/variants/${channel.replace(/-+/g, '-')}.md`

    const existingArtifact = await ctx.db
      .query('artifacts')
      .withIndex('by_user_context_path', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId).eq('path', path),
      )
      .first()

    if (existingArtifact && existingArtifact.type !== 'variant') {
      throw new Error('Artifact path is already used by a message.')
    }
    if (
      existingArtifact?.sourceArtifactId &&
      existingArtifact.sourceArtifactId !== args.sourceArtifactId
    ) {
      throw new Error('Variant path belongs to a different source artifact.')
    }

    const now = Date.now()
    const artifactId =
      existingArtifact?._id ??
      (await ctx.db.insert('artifacts', {
        userId,
        contextId: args.contextId,
        type: 'variant',
        path,
        channel,
        sourceArtifactId: args.sourceArtifactId,
        createdAt: now,
        updatedAt: now,
      }))

    if (existingArtifact) {
      await ctx.db.patch(artifactId, {
        channel,
        sourceArtifactId: args.sourceArtifactId,
      })
    }

    const versionId = await ctx.db.insert('artifactVersions', {
      userId,
      artifactId,
      contextId: args.contextId,
      content,
      sourceVersionId: args.sourceVersionId,
      createdAt: now,
    })

    await ctx.db.patch(artifactId, {
      latestVersionId: versionId,
      updatedAt: now,
    })

    return { artifactId, versionId, path }
  },
})
