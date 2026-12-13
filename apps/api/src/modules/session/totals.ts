import { inArray, sql } from 'drizzle-orm'
import { type MuscleSets, muscleSets } from '@cedo/contract'
import { db } from '../../db/client.ts'
import type { AccessContext } from '../../db/ownable.ts'
import { setLogs } from '../../db/schema.ts'
import { musclesOf } from '../exercise/areas.ts'
import { liftedOf } from './sets-of.ts'

/** What a session did: its working sets, the weight they lifted, and what they worked per muscle. */
export interface SessionTotals {
  readonly sets: number
  readonly lifted: number
  readonly muscleSets: MuscleSets[]
}

/**
 * What each of these sessions did, for a whole page in TWO queries, never one per session: its
 * working sets counted per exercise, then those exercises' muscles, each found by its key — spread
 * by the contract's own rule (`muscleSets`). Warm-ups are excluded from all of it: they are not
 * work performed (docs/adr/0012-progression-rules.md). An exercise out of reach still counts its
 * sets and its weight, which are the reader's, and adds no muscles, which are not.
 */
export async function totalsFor(
  reader: AccessContext,
  sessionIds: readonly string[],
): Promise<ReadonlyMap<string, SessionTotals>> {
  if (sessionIds.length === 0) return new Map()

  const perExercise = await db
    .select({
      sessionId: setLogs.sessionId,
      exerciseId: setLogs.exerciseId,
      sets: sql<number>`count(*) filter (where not ${setLogs.isWarmup})`.mapWith(Number),
      // What each working set lifted (`liftedOf`: a bigint, assistance none), summed.
      lifted:
        sql<number>`coalesce(sum(${liftedOf(setLogs)}) filter (where not ${setLogs.isWarmup}), 0)`.mapWith(
          Number,
        ),
    })
    .from(setLogs)
    .where(inArray(setLogs.sessionId, [...sessionIds]))
    .groupBy(setLogs.sessionId, setLogs.exerciseId)
  const loads = await musclesOf(
    reader,
    perExercise.filter((e) => e.sets > 0).map((e) => e.exerciseId),
  )

  const bySession = new Map<string, (typeof perExercise)[number][]>()
  for (const e of perExercise)
    bySession.set(e.sessionId, [...(bySession.get(e.sessionId) ?? []), e])
  return new Map(
    [...bySession].map(([id, exercises]) => [
      id,
      {
        sets: exercises.reduce((n, e) => n + e.sets, 0),
        lifted: exercises.reduce((n, e) => n + e.lifted, 0),
        muscleSets: muscleSets(
          exercises.map((e) => ({ muscles: loads.get(e.exerciseId) ?? [], sets: e.sets })),
        ),
      },
    ]),
  )
}
