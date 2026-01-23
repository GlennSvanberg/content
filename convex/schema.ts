import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export default defineSchema({
  contexts: defineTable({
    name: v.string(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  }).index('by_createdAt', ['createdAt']),
  threads: defineTable({
    contextId: v.id('contexts'),
    title: v.string(),
    createdAt: v.number(),
  })
    .index('by_context', ['contextId'])
    .index('by_context_createdAt', ['contextId', 'createdAt']),
  contextBriefs: defineTable({
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    status: v.union(v.literal('draft'), v.literal('frozen')),
    content: v.string(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index('by_thread_status', ['threadId', 'status'])
    .index('by_thread_status_createdAt', ['threadId', 'status', 'createdAt']),
  artifacts: defineTable({
    contextId: v.id('contexts'),
    type: v.literal('message'),
    path: v.string(),
    latestVersionId: v.optional(v.id('artifactVersions')),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_context_path', ['contextId', 'path']),
  artifactVersions: defineTable({
    artifactId: v.id('artifacts'),
    contextId: v.id('contexts'),
    runId: v.optional(v.id('runs')),
    content: v.string(),
    createdAt: v.number(),
  }).index('by_artifact', ['artifactId']),
  runs: defineTable({
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    contextBriefId: v.id('contextBriefs'),
    status: v.union(v.literal('succeeded'), v.literal('failed')),
    outputVersionIds: v.array(v.id('artifactVersions')),
    createdAt: v.number(),
    error: v.optional(v.string()),
  })
    .index('by_context', ['contextId'])
    .index('by_thread', ['threadId']),
})
