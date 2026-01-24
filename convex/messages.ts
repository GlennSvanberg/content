import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

export const listByThread = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId) {
      return []
    }

    return await ctx.db
      .query('messages')
      .withIndex('by_user_thread_createdAt', (q) =>
        q.eq('userId', userId).eq('threadId', args.threadId),
      )
      .collect()
  },
})

export const send = mutation({
  args: {
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    role: v.union(v.literal('user'), v.literal('assistant')),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId) {
      throw new Error('Thread not found.')
    }
    if (thread.contextId !== args.contextId) {
      throw new Error('Thread does not belong to this context.')
    }

    const content = args.content.trim()
    if (!content) {
      throw new Error('Message content is required.')
    }

    return await ctx.db.insert('messages', {
      userId,
      contextId: args.contextId,
      threadId: args.threadId,
      role: args.role,
      content,
      createdAt: Date.now(),
    })
  },
})
