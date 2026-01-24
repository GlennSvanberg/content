import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'

export const getDraft = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId) {
      return null
    }

    return await ctx.db
      .query('contextBriefs')
      .withIndex('by_user_thread_status', (q) =>
        q.eq('userId', userId).eq('threadId', args.threadId).eq('status', 'draft'),
      )
      .first()
  },
})

export const getLatestFrozen = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId) {
      return null
    }

    return await ctx.db
      .query('contextBriefs')
      .withIndex('by_user_thread_status_createdAt', (q) =>
        q
          .eq('userId', userId)
          .eq('threadId', args.threadId)
          .eq('status', 'frozen'),
      )
      .order('desc')
      .first()
  },
})

export const upsertDraft = mutation({
  args: {
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId || thread.contextId !== args.contextId) {
      throw new Error('Thread not found.')
    }

    const existing = await ctx.db
      .query('contextBriefs')
      .withIndex('by_user_thread_status', (q) =>
        q.eq('userId', userId).eq('threadId', args.threadId).eq('status', 'draft'),
      )
      .first()

    if (existing) {
      await ctx.db.patch(existing._id, {
        content: args.content,
        updatedAt: Date.now(),
      })
      return existing._id
    }

    return await ctx.db.insert('contextBriefs', {
      userId,
      contextId: args.contextId,
      threadId: args.threadId,
      status: 'draft',
      content: args.content,
      createdAt: Date.now(),
    })
  },
})

export const freezeDraft = mutation({
  args: {
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      throw new Error('Context not found.')
    }
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId || thread.contextId !== args.contextId) {
      throw new Error('Thread not found.')
    }

    const draft = await ctx.db
      .query('contextBriefs')
      .withIndex('by_user_thread_status', (q) =>
        q.eq('userId', userId).eq('threadId', args.threadId).eq('status', 'draft'),
      )
      .first()

    if (!draft) {
      throw new Error('No draft context brief to freeze.')
    }

    return await ctx.db.insert('contextBriefs', {
      userId,
      contextId: args.contextId,
      threadId: args.threadId,
      status: 'frozen',
      content: draft.content,
      createdAt: Date.now(),
    })
  },
})
