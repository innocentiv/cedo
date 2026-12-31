import { eq } from 'drizzle-orm'
import type { Database, Transaction } from '../../db/client.ts'
import { progressionSteps } from '../../db/schema.ts'
import type { Caller } from '../../plugins/auth.ts'

/** The entries the caller has steps on: where their target is their own already, not the plan's. */
export async function steppedEntries(
  on: Database | Transaction,
  caller: Caller,
): Promise<ReadonlySet<string>> {
  const rows = await on
    .selectDistinct({ entryId: progressionSteps.entryId })
    .from(progressionSteps)
    .where(eq(progressionSteps.userId, caller.userId))
  return new Set(rows.map((r) => r.entryId))
}
