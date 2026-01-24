import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export default defineSchema({
  contexts: defineTable({
    userId: v.string(),
    name: v.string(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index('by_user_createdAt', ['userId', 'createdAt'])
    .index('by_createdAt', ['createdAt']),
  threads: defineTable({
    userId: v.string(),
    contextId: v.id('contexts'),
    title: v.string(),
    createdAt: v.number(),
  })
    .index('by_context', ['contextId'])
    .index('by_context_createdAt', ['contextId', 'createdAt'])
    .index('by_user_context_createdAt', ['userId', 'contextId', 'createdAt']),
  contextBriefs: defineTable({
    userId: v.string(),
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    status: v.union(v.literal('draft'), v.literal('frozen')),
    content: v.string(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index('by_thread_status', ['threadId', 'status'])
    .index('by_thread_status_createdAt', ['threadId', 'status', 'createdAt'])
    .index('by_user_thread_status', ['userId', 'threadId', 'status'])
    .index('by_user_thread_status_createdAt', [
      'userId',
      'threadId',
      'status',
      'createdAt',
    ]),
  artifacts: defineTable({
    userId: v.string(),
    contextId: v.id('contexts'),
    type: v.union(
      v.literal('message'),
      v.literal('variant'),
      v.literal('tweet'),
      v.literal('linkedinPost'),
      v.literal('article'),
      v.literal('podcast'),
    ),
    path: v.string(),
    channel: v.optional(v.string()),
    sourceArtifactId: v.optional(v.id('artifacts')),
    latestVersionId: v.optional(v.id('artifactVersions')),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_context_path', ['contextId', 'path'])
    .index('by_user_context_path', ['userId', 'contextId', 'path'])
    .index('by_context_type', ['contextId', 'type'])
    .index('by_user_context_type', ['userId', 'contextId', 'type'])
    .index('by_source_createdAt', ['sourceArtifactId', 'createdAt'])
    .index('by_user_source_createdAt', ['userId', 'sourceArtifactId', 'createdAt']),
  artifactVersions: defineTable({
    userId: v.string(),
    artifactId: v.id('artifacts'),
    contextId: v.id('contexts'),
    runId: v.optional(v.id('runs')),
    sourceVersionId: v.optional(v.id('artifactVersions')),
    content: v.string(),
    createdAt: v.number(),
  })
    .index('by_artifact', ['artifactId'])
    .index('by_user_artifact', ['userId', 'artifactId']),
  runs: defineTable({
    userId: v.string(),
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    contextBriefId: v.optional(v.id('contextBriefs')),
    threadIds: v.optional(v.array(v.id('threads'))),
    contextBriefIds: v.optional(v.array(v.id('contextBriefs'))),
    artifactType: v.optional(
      v.union(
        v.literal('message'),
        v.literal('tweet'),
        v.literal('linkedinPost'),
        v.literal('article'),
        v.literal('podcast'),
      ),
    ),
    status: v.union(
      v.literal('running'),
      v.literal('succeeded'),
      v.literal('failed'),
    ),
    outputVersionIds: v.array(v.id('artifactVersions')),
    createdAt: v.number(),
    error: v.optional(v.string()),
  })
    .index('by_context', ['contextId'])
    .index('by_thread', ['threadId'])
    .index('by_user_context', ['userId', 'contextId'])
    .index('by_user_thread', ['userId', 'threadId'])
    .index('by_user_context_createdAt', ['userId', 'contextId', 'createdAt'])
    .index('by_user_thread_createdAt', ['userId', 'threadId', 'createdAt']),
  messages: defineTable({
    userId: v.string(),
    contextId: v.id('contexts'),
    threadId: v.id('threads'),
    role: v.union(v.literal('user'), v.literal('assistant')),
    content: v.string(),
    createdAt: v.number(),
  })
    .index('by_thread', ['threadId'])
    .index('by_thread_createdAt', ['threadId', 'createdAt'])
    .index('by_user_thread_createdAt', ['userId', 'threadId', 'createdAt']),
  comments: defineTable({
    userId: v.string(),
    contextId: v.id('contexts'),
    artifactId: v.id('artifacts'),
    versionId: v.id('artifactVersions'),
    content: v.string(),
    createdAt: v.number(),
  })
    .index('by_version_createdAt', ['versionId', 'createdAt'])
    .index('by_user_version_createdAt', ['userId', 'versionId', 'createdAt'])
    .index('by_artifact_createdAt', ['artifactId', 'createdAt'])
    .index('by_user_artifact_createdAt', ['userId', 'artifactId', 'createdAt']),
})
