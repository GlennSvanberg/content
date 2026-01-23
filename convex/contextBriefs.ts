import { v } from 'convex/values'
import { mutation, query } from './_generated/server'

export const getDraft = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('contextBriefs')
      .withIndex('by_thread_status', (q) =>
        q.eq('threadId', args.threadId).eq('status', 'draft'),
      )
      .first()
  },
})

export const getLatestFrozen = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('contextBriefs')
      .withIndex('by_thread_status_createdAt', (q) =>
        q.eq('threadId', args.threadId).eq('status', 'frozen'),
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
    const existing = await ctx.db
      .query('contextBriefs')
      .withIndex('by_thread_status', (q) =>
        q.eq('threadId', args.threadId).eq('status', 'draft'),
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
    const draft = await ctx.db
      .query('contextBriefs')
      .withIndex('by_thread_status', (q) =>
        q.eq('threadId', args.threadId).eq('status', 'draft'),
      )
      .first()

    if (!draft) {
      throw new Error('No draft context brief to freeze.')
    }

    return await ctx.db.insert('contextBriefs', {
      contextId: args.contextId,
      threadId: args.threadId,
      status: 'frozen',
      content: draft.content,
      createdAt: Date.now(),
    })
  },
})
