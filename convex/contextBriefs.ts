import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { getUserId } from './lib/identity'
import type { Id } from './_generated/dataModel'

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

export const getLatestByThread = query({
  args: {
    threadId: v.id('threads'),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const thread = await ctx.db.get(args.threadId)
    if (!thread || thread.userId !== userId) {
      return null
    }

    const draft = await ctx.db
      .query('contextBriefs')
      .withIndex('by_user_thread_status', (q) =>
        q.eq('userId', userId).eq('threadId', args.threadId).eq('status', 'draft'),
      )
      .first()

    if (draft) {
      return draft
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

export const getLatestFrozenByThreads = query({
  args: {
    contextId: v.id('contexts'),
    threadIds: v.array(v.id('threads')),
  },
  handler: async (ctx, args) => {
    const userId = getUserId()
    const context = await ctx.db.get(args.contextId)
    if (!context || context.userId !== userId) {
      return []
    }

    const threadIds = Array.from(new Set(args.threadIds))
    const results: Array<{
      threadId: Id<'threads'>
      threadTitle: string
      briefId: Id<'contextBriefs'>
      content: string
      createdAt: number
    }> = []

    for (const threadId of threadIds) {
      const thread = await ctx.db.get(threadId)
      if (!thread || thread.userId !== userId) {
        continue
      }
      if (thread.contextId !== args.contextId) {
        continue
      }

      const brief = await ctx.db
        .query('contextBriefs')
        .withIndex('by_user_thread_status_createdAt', (q) =>
          q.eq('userId', userId).eq('threadId', threadId).eq('status', 'frozen'),
        )
        .order('desc')
        .first()

      if (!brief) {
        continue
      }

      results.push({
        threadId,
        threadTitle: thread.title,
        briefId: brief._id,
        content: brief.content,
        createdAt: brief.createdAt,
      })
    }

    return results
  },
})

export const getLatestByThreadsAny = query({
  args: {
    contextId: v.union(v.id('contexts'), v.null()),
    threadIds: v.array(v.id('threads')),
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

    const threadIds = Array.from(new Set(args.threadIds))
    const results: Array<{
      threadId: Id<'threads'>
      threadTitle: string
      status: 'available' | 'missing'
      briefId: Id<'contextBriefs'> | null
      content: string
      createdAt: number | null
    }> = []

    for (const threadId of threadIds) {
      const thread = await ctx.db.get(threadId)
      if (!thread || thread.userId !== userId) {
        continue
      }
      if (thread.contextId !== args.contextId) {
        continue
      }

      const frozen = await ctx.db
        .query('contextBriefs')
        .withIndex('by_user_thread_status_createdAt', (q) =>
          q.eq('userId', userId).eq('threadId', threadId).eq('status', 'frozen'),
        )
        .order('desc')
        .first()

      if (frozen) {
        results.push({
          threadId,
          threadTitle: thread.title,
          status: 'available',
          briefId: frozen._id,
          content: frozen.content,
          createdAt: frozen.createdAt,
        })
        continue
      }

      const draft = await ctx.db
        .query('contextBriefs')
        .withIndex('by_user_thread_status', (q) =>
          q.eq('userId', userId).eq('threadId', threadId).eq('status', 'draft'),
        )
        .first()

      if (draft) {
        results.push({
          threadId,
          threadTitle: thread.title,
          status: 'available',
          briefId: draft._id,
          content: draft.content,
          createdAt: draft.createdAt,
        })
        continue
      }

      results.push({
        threadId,
        threadTitle: thread.title,
        status: 'missing',
        briefId: null,
        content: '',
        createdAt: null,
      })
    }

    return results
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
