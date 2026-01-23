import { v } from 'convex/values'
import { mutation, query } from './_generated/server'

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query('contexts').collect()
  },
})

export const create = mutation({
  args: {
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const createdAt = Date.now()
    const name = args.name?.trim() || 'Untitled Context'

    return await ctx.db.insert('contexts', {
      name,
      createdAt,
    })
  },
})
