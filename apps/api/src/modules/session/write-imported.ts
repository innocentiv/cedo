import { sql } from 'drizzle-orm'
import type { LogSetInput } from '@cedo/contract'
import type { Transaction } from '../../db/client.ts'
import { setLogs, workoutSessions } from '../../db/schema.ts'
import { inChunks } from '../../lib/chunks.ts'
import type { Caller } from '../../plugins/auth.ts'
import { numberedInOrder } from './numbering.ts'

/** A finished session to be written under an id already chosen, its sets in the order done. */
export interface ImportedSession {
  readonly id: string
  readonly workoutId: string | null
  readonly dayId: string | null
  readonly startedAt: Date
  readonly endedAt: Date
  readonly notes: string | null
  readonly sets: readonly { readonly loggedAt: string; readonly input: LogSetInput }[]
}

/**
 * A backup's sessions, as they were done, in an import's transaction (ADR-0036). Finished, so none
 * is ever in progress; their steps are the import's to write or take again, once for all of them,
 * where `changeSession` would take them session by session.
 *
 * Each set a microsecond after the one before it: a file says milliseconds, and sets logged in one
 * would otherwise lose their order.
 */
export async function insertFinished(
  tx: Transaction,
  caller: Caller,
  imported: readonly ImportedSession[],
): Promise<void> {
  await inChunks(imported, async (chunk) => {
    await tx.insert(workoutSessions).values(
      chunk.map(({ id, workoutId, dayId, startedAt, endedAt, notes }) => ({
        id,
        userId: caller.userId,
        workoutId,
        dayId,
        startedAt,
        endedAt,
        notes,
      })),
    )
  })
  const sets = imported.flatMap((session) =>
    numberedInOrder(session.sets.map((s) => s.input)).map((set, i) =>
      Object.assign(set, {
        sessionId: session.id,
        loggedAt: sql<Date>`${session.sets[i]?.loggedAt}::timestamptz + ${i}::integer * interval '1 microsecond'`,
      }),
    ),
  )
  await inChunks(sets, async (chunk) => await tx.insert(setLogs).values(chunk))
}
