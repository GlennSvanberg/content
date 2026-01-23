import { v } from 'convex/values'
import { mutation } from './_generated/server'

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
    const path = args.path?.trim() || DEFAULT_PATH
    const frozenBrief = await ctx.db
      .query('contextBriefs')
      .withIndex('by_thread_status_createdAt', (q) =>
        q.eq('threadId', args.threadId).eq('status', 'frozen'),
      )
      .order('desc')
      .first()

    if (!frozenBrief) {
      throw new Error('No frozen context brief found.')
    }

    const existingArtifact = await ctx.db
      .query('artifacts')
      .withIndex('by_context_path', (q) =>
        q.eq('contextId', args.contextId).eq('path', path),
      )
      .first()

    const now = Date.now()
    const artifactId =
      existingArtifact?._id ??
      (await ctx.db.insert('artifacts', {
        contextId: args.contextId,
        type: 'message',
        path,
        createdAt: now,
        updatedAt: now,
      }))

    const content = buildCanonicalMessage(frozenBrief.content)
    const versionId = await ctx.db.insert('artifactVersions', {
      artifactId,
      contextId: args.contextId,
      content,
      createdAt: now,
    })

    await ctx.db.patch(artifactId, {
      latestVersionId: versionId,
      updatedAt: now,
    })

    const runId = await ctx.db.insert('runs', {
      contextId: args.contextId,
      threadId: args.threadId,
      contextBriefId: frozenBrief._id,
      status: 'succeeded',
      outputVersionIds: [versionId],
      createdAt: now,
    })

    await ctx.db.patch(versionId, {
      runId,
    })

    return {
      runId,
      versionId,
      artifactId,
    }
  },
})
