import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

export const listByContext = query({
  args: {
    contextId: v.union(v.id('contexts'), v.null()),
  },
  handler: async (ctx, args) => {
    if (!args.contextId) {
      return []
    }
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      return []
    }

    return await ctx.db
      .query('threads')
      .withIndex('by_user_context_createdAt', (q) =>
        q.eq('userId', userId).eq('contextId', args.contextId),
      )
      .collect()
  },
})

export const create = mutation({
  args: {
    contextId: v.id('contexts'),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }

    const createdAt = Date.now()
    const title = args.title?.trim() || 'Untitled Thread'

    return await ctx.db.insert('threads', {
      userId,
      contextId: args.contextId,
      title,
      createdAt,
    })
  },
})
