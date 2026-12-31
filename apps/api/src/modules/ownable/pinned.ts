import { eq } from 'drizzle-orm'
import type { Database, Transaction } from '../../db/client.ts'
import type { Caller } from '../../plugins/auth.ts'
import { type OwnableKindName, favouritesOf } from './write.ts'

/** What the caller has pinned, of a kind. */
export async function pinnedBy(
  on: Database | Transaction,
  caller: Caller,
  noun: OwnableKindName,
): Promise<Set<string>> {
  const favourites = favouritesOf(noun)
  const rows = await on
    .select({ id: favourites.targetId })
    .from(favourites)
    .where(eq(favourites.userId, caller.userId))
  return new Set(rows.map((r) => r.id))
}
