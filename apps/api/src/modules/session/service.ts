import { and, asc, eq, isNotNull, sql } from 'drizzle-orm'
import {
  type LoggedExercise,
  REST_EXTENSION_S,
  type RestChange,
  type SetLog,
  type WorkoutSession,
  personalBestsIn,
} from '@cedo/contract'
import { db } from '../../db/client.ts'
import { setLogs, workoutSessions } from '../../db/schema.ts'
import { loggedExercises } from '../exercise/areas.ts'
import { isForeignKeyRefusal, notFound } from '../../lib/error.ts'
import type { Caller } from '../../plugins/auth.ts'
import { type Training, own, sessionsOf } from '../coaching/training.ts'
import { earlierBests } from './bests.ts'
import { setsIn } from './sets-in.ts'

/**
 * Sessions are PERSONAL. They are not `ownable()` — they belong to a `user_id` directly and are
 * never shared, favourited or transferred: a write is only ever to the caller's own, and a read of
 * someone else's goes through `Training`. See docs/03-domain-model.md.
 */
export const ownedBy = (caller: Caller) => sessionsOf(own(caller))

export type SessionRow = typeof workoutSessions.$inferSelect
/**
 * A set's row. `setsIn` gives it this shape too, with `entryId` the entry as the reader reaches it —
 * the one `read` hands to `toLog`.
 */
type LogRow = typeof setLogs.$inferSelect

const toLog = (row: LogRow, exercise: LoggedExercise | null, personalBest: boolean): SetLog => ({
  id: row.id,
  entryId: row.entryId,
  exerciseId: row.exerciseId,
  exercise,
  setIndex: row.setIndex,
  isWarmup: row.isWarmup,
  weightG: row.weightG,
  reps: row.reps,
  reserve: row.reserve,
  durationS: row.durationS,
  distanceMm: row.distanceMm,
  loggedAt: row.loggedAt.toISOString(),
  personalBest,
  idempotencyKey: row.idempotencyKey,
})

interface LoggedRow {
  readonly log: LogRow
  readonly exercise: LoggedExercise | null
  readonly personalBest: boolean
}

export const toSession = (row: SessionRow, logs: readonly LoggedRow[]): WorkoutSession => ({
  id: row.id,
  workoutId: row.workoutId,
  dayId: row.dayId,
  startedAt: row.startedAt.toISOString(),
  endedAt: row.endedAt?.toISOString() ?? null,
  notes: row.notes,
  logs: logs.map((l) => toLog(l.log, l.exercise, l.personalBest)),
  rest:
    row.restSince === null || row.restEndsAt === null
      ? null
      : { since: row.restSince.toISOString(), endsAt: row.restEndsAt.toISOString() },
})

/**
 * +30 s, or skip — of the rest running after the session's `sets`th set, and only that one (#38).
 * Named by how many sets there were when it was tapped, not by a time: a set logged without a
 * signal is dated by the phone until the server has it, and by the server after. Sent in the
 * session's queue behind the sets, a change finds its rest still running — or, the next set logged
 * since, changes nothing. Skipped, it ends when it began: kept, so a reload or another device reads
 * it skipped.
 */
export async function changeRest(
  caller: Caller,
  sessionId: string,
  { sets, change }: RestChange,
): Promise<void> {
  const logged = db.$count(setLogs, eq(setLogs.sessionId, workoutSessions.id))
  await db
    .update(workoutSessions)
    .set(
      change === 'skip'
        ? { restEndsAt: sql`${workoutSessions.restSince}` }
        : {
            restEndsAt: sql`${workoutSessions.restEndsAt} + make_interval(secs => ${REST_EXTENSION_S})`,
          },
    )
    .where(
      and(
        ownedBy(caller),
        eq(workoutSessions.id, sessionId),
        isNotNull(workoutSessions.restSince),
        sql`${logged} = ${sets}`,
      ),
    )
}

/** One of the caller's own sessions, read back after a write to it. */
export const readOwn = async (caller: Caller, id: string): Promise<WorkoutSession> =>
  await read(own(caller), id)

/** A session and its logs, as the caller sees them. Read on its own, it is `plan.ts`'s `get`. */
export async function read(training: Training, id: string): Promise<WorkoutSession> {
  const [row] = await db
    .select()
    .from(workoutSessions)
    .where(and(sessionsOf(training), eq(workoutSessions.id, id)))
    .limit(1)
  if (row === undefined) throw notFound('session')

  /**
   * Every log is the caller's and is listed, each with its plan entry as the reader reaches it
   * (`setsIn`): a set whose entry is gone or out of reach reads `entryId: null`, as one logged
   * without a plan, which is how the server numbers it and rests after it — they read the same
   * relation, so the screen's "N done", the next number and the rest cannot disagree. Its
   * exercise — name, tracking mode, area — comes only while the reader can still see it
   * (`loggedExercises`): null after losing its group.
   */
  const sets = setsIn(training.reader, row)
  const logs = await db.select().from(sets).orderBy(asc(sets.loggedAt), asc(sets.setIndex))
  const named = await loggedExercises(
    training.reader,
    logs.map((l) => l.exerciseId),
  )

  // Judged only of what the reader can see: an exercise out of reach has no mode to judge it by.
  const bests = personalBestsIn(
    logs,
    await earlierBests(training, row.startedAt, [...named.keys()]),
    (exerciseId) => named.get(exerciseId)?.tracking ?? null,
  )
  return toSession(
    row,
    logs.map((log) => ({
      log,
      exercise: named.get(log.exerciseId) ?? null,
      personalBest: bests.has(log.id),
    })),
  )
}

/**
 * A plan save can delete an entry between `assertLoggable` and the insert — validation reads, it
 * does not lock. The foreign key then refuses the insert; that is the same "No such entry" the
 * check would have given a moment later, not a 500. The transaction rolls back either way.
 */
export function rethrowMissingEntry(error: unknown): never {
  if (isForeignKeyRefusal(error)) throw notFound('entry')
  throw error
}
