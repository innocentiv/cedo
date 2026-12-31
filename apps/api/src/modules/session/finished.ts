import { and, asc, isNotNull } from 'drizzle-orm'
import { db } from '../../db/client.ts'
import { workoutSessions } from '../../db/schema.ts'
import { groupBy } from '../../lib/keyset.ts'
import { type Training, sessionsOf } from '../coaching/training.ts'
import { setsOf } from './sets-of.ts'

/**
 * A training's finished sessions as rows, oldest first, each with its sets in the order done: what a
 * backup carries (ADR-0036). Ids, not names — whoever reads this says which of them they can still
 * reach. `training-log.ts` is the same sessions named and totalled, for reading.
 */
export async function finishedSessions(training: Training) {
  const sets = setsOf(training)
  const [sessions, done] = await Promise.all([
    db
      .select()
      .from(workoutSessions)
      .where(and(sessionsOf(training), isNotNull(workoutSessions.endedAt)))
      .orderBy(asc(workoutSessions.startedAt), asc(workoutSessions.id)),
    db
      .select()
      .from(sets)
      .where(isNotNull(sets.endedAt))
      .orderBy(asc(sets.loggedAt), asc(sets.setIndex)),
  ])
  const setsBySession = groupBy(done, (set) => set.sessionId)
  return sessions.flatMap(({ endedAt, ...session }) =>
    endedAt === null ? [] : [{ ...session, endedAt, sets: setsBySession.get(session.id) ?? [] }],
  )
}

export type FinishedSession = Awaited<ReturnType<typeof finishedSessions>>[number]
