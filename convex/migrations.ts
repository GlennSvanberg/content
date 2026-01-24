import { mutation } from './_generated/server'
import { getUserId } from './lib/identity'

const TABLES = [
  'contexts',
  'threads',
  'contextBriefs',
  'artifacts',
  'artifactVersions',
  'runs',
  'messages',
] as const

export const backfillUserId = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = getUserId()
    let updated = 0

    for (const table of TABLES) {
      const records = await ctx.db.query(table).collect()
      for (const record of records) {
        if (!record.userId) {
          await ctx.db.patch(record._id, { userId })
          updated += 1
        }
      }
    }

    return { updated }
  },
})
