import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { Page, SessionQuery, WorkoutSessionSummary } from '@cedo/contract'
import { db } from '../../db/client.ts'
import { workoutSessions } from '../../db/schema.ts'
import { visibleWorkoutDays, visibleWorkouts } from '../../db/visible.ts'
import { afterCursor, cursorMicros, decodeCursor, encodeCursor } from './cursor.ts'
import { bestsPerSession } from './page-bests.ts'
import { type SessionTotals, totalsFor } from './totals.ts'
import { type Training, sessionsOf } from '../coaching/training.ts'
import type { SessionRow } from './service.ts'

/**
 * `GET /sessions` — the landing screen's query, and the one read that must survive losing access to
 * what it points at. See docs/06-api.md.
 */

/**
 * The page itself. Split from `list` because the joins carry the interesting decision and the
 * folding afterwards is bookkeeping.
 */
async function page(training: Training, query: SessionQuery) {
  const conditions = [sessionsOf(training)]
  if (query.workoutId !== undefined) conditions.push(eq(workoutSessions.workoutId, query.workoutId))
  if (query.since !== undefined)
    conditions.push(sql`${workoutSessions.startedAt} >= ${query.since}`)
  if (query.inProgress !== undefined) {
    conditions.push(
      query.inProgress ? isNull(workoutSessions.endedAt) : isNotNull(workoutSessions.endedAt),
    )
  }
  /**
   * Keyset on (started_at, id) descending, which is exactly workout_sessions_user_time_idx —
   * including the id column, so the index serves the ordering and the walk stops at the page size.
   *
   * The id tiebreaker orders sessions with an identical `started_at`; it does NOT rescue a cursor
   * that has lost precision. A millisecond cursor sits below every session in its own millisecond,
   * so they were all skipped regardless of id. The cursor is exact to the microsecond — see
   * `cursor.ts`.
   */
  const after = decodeCursor(query.cursor)
  if (after !== null) conditions.push(afterCursor(after))

  const workouts = visibleWorkouts(training.reader)
  const days = visibleWorkoutDays(training.reader)
  return await db
    .select({
      session: workoutSessions,
      workoutName: workouts.name,
      dayName: days.name,
      micros: cursorMicros,
    })
    .from(workoutSessions)
    /**
     * LEFT joins onto the visible relations: the session is the caller's own and must always be
     * listed, but the workout it points at may have become unreachable since — a shared group they
     * were removed from still leaves their sessions behind, referencing it. The left join yields
     * `workoutName: null` instead of dropping the session or naming something they can no longer
     * open. `WorkoutSessionSummary` already types both names as nullable.
     *
     * A day carries its workout's owner, so it is readable exactly when its workout is, with no
     * join through the workout. See docs/03-domain-model.md.
     */
    .leftJoin(workouts, eq(workouts.id, workoutSessions.workoutId))
    .leftJoin(days, eq(days.id, workoutSessions.dayId))
    .where(and(...conditions))
    .orderBy(desc(workoutSessions.startedAt), desc(workoutSessions.id))
    .limit(query.limit + 1)
}

export async function list(
  training: Training,
  query: SessionQuery,
): Promise<Page<WorkoutSessionSummary>> {
  const rows = await page(training, query)

  const hasMore = rows.length > query.limit
  const items = rows.slice(0, query.limit)
  const last = items.at(-1)

  const totals = await totalsFor(
    training.reader,
    items.map((r) => r.session.id),
  )
  const bests = await bestsPerSession(
    training,
    items.map((r) => r.session),
  )

  return {
    items: items.map((r) => toSummary(r, totals.get(r.session.id), bests.get(r.session.id))),
    nextCursor:
      hasMore && last !== undefined
        ? encodeCursor({ micros: last.micros, id: last.session.id })
        : null,
  }
}

interface SummaryRow {
  readonly session: SessionRow
  readonly workoutName: string | null
  readonly dayName: string | null
}

function toSummary(
  r: SummaryRow,
  totals: SessionTotals | undefined,
  personalBests = 0,
): WorkoutSessionSummary {
  return {
    id: r.session.id,
    workoutId: r.session.workoutId,
    dayId: r.session.dayId,
    startedAt: r.session.startedAt.toISOString(),
    endedAt: r.session.endedAt?.toISOString() ?? null,
    notes: r.session.notes,
    workoutName: r.workoutName,
    dayName: r.dayName,
    setCount: totals?.sets ?? 0,
    liftedG: totals?.lifted ?? 0,
    personalBests,
    muscleSets: totals?.muscleSets ?? [],
  }
}
