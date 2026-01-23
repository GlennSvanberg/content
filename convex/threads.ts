import { v } from 'convex/values'
import { mutation, query } from './_generated/server'

export const listByContext = query({
  args: {
    contextId: v.id('contexts'),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('threads')
      .withIndex('by_context', (q) => q.eq('contextId', args.contextId))
      .collect()
  },
})

export const create = mutation({
  args: {
    contextId: v.id('contexts'),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const createdAt = Date.now()
    const title = args.title?.trim() || 'Untitled Thread'

    return await ctx.db.insert('threads', {
      contextId: args.contextId,
      title,
      createdAt,
    })
  },
})
