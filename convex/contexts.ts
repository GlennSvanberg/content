import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = getUserId()
    return await ctx.db
      .query('contexts')
      .withIndex('by_user_createdAt', (q) => q.eq('userId', userId))
      .collect()
  },
})

export const create = mutation({
  args: {
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const createdAt = Date.now()
    const name = args.name?.trim() || 'Untitled Context'

    return await ctx.db.insert('contexts', {
      userId,
      name,
      createdAt,
    })
  },
})
