import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { NO_TARGET, type Rest, restOf, sToMs } from '@cedo/contract'
import type { Transaction } from '../../db/client.ts'
import { workoutSessions } from '../../db/schema.ts'
import { visibleExercises, visibleWorkoutSets } from '../../db/visible.ts'
import type { Caller } from '../../plugins/auth.ts'
import { planEntries } from '../workout/plan.ts'
import { ownedBy } from './service.ts'
import { setsIn } from './sets-in.ts'

/** No rest running (#38): its set undone, or the session finished. */
const NO_REST = { restSince: null, restEndsAt: null } as const

/**
 * The rest a session has running, as the server keeps it (#38): worked out by the contract's
 * `restOf` — the app's own rule, so the phone and the server agree — with every change to the
 * session (`changeSession`), in its transaction, then +30 s or skipped as the athlete says
 * (`changeRest`). What the countdown counts to, on every device. See
 * docs/adr/0025-rest-kept-by-the-server.md.
 */

/**
 * The rest running now, worked out again and kept, in the change's transaction and under its lock:
 * after a set is logged, corrected or removed, or the session finished. The same rest as before — a
 * set sent twice, an older one undone — keeps its +30 s and its skip; a new one starts as long as
 * its set says. None runs in a finished session.
 */
export async function keepRest(tx: Transaction, caller: Caller, sessionId: string): Promise<void> {
  const rest = await restNow(tx, caller, sessionId)
  if (rest === null) {
    await tx
      .update(workoutSessions)
      .set(NO_REST)
      .where(and(ownedBy(caller), eq(workoutSessions.id, sessionId)))
    return
  }
  // ISO strings, cast in SQL: a JS Date inside raw `sql` bypasses the column encoder.
  const since = sql`${rest.since}::timestamptz`
  const ends = new Date(Date.parse(rest.since) + sToMs(rest.seconds)).toISOString()
  const same = sql`${workoutSessions.restSince} = ${since}`
  await tx
    .update(workoutSessions)
    .set({
      restSince: sql`${since}`,
      restEndsAt: sql`case when ${same} then ${workoutSessions.restEndsAt} else ${ends}::timestamptz end`,
    })
    .where(and(ownedBy(caller), eq(workoutSessions.id, sessionId)))
}

/**
 * The rest running now in one of the caller's sessions, as the contract's `restOf` says (#38) — read
 * narrowly, in four queries, since it is read with every set logged: the session, its sets — each
 * with its entry as the caller reaches it (`setsIn`), as the app reads them — its day's entries —
 * whether the caller can see each exercise, never its name — and their sets' kinds. The whole
 * session read hydrates every exercise of the day, which a rest does not need.
 */
async function restNow(tx: Transaction, caller: Caller, sessionId: string): Promise<Rest | null> {
  const [session] = await tx
    .select({ workoutId: workoutSessions.workoutId, dayId: workoutSessions.dayId })
    .from(workoutSessions)
    // In progress only: a finished session rests no more.
    .where(and(ownedBy(caller), eq(workoutSessions.id, sessionId), isNull(workoutSessions.endedAt)))
    .limit(1)
  if (session === undefined) return null
  const sets = setsIn(caller, { id: sessionId, workoutId: session.workoutId })
  const logs = await tx
    .select({
      id: sets.id,
      entryId: sets.entryId,
      isWarmup: sets.isWarmup,
      loggedAt: sets.loggedAt,
      reps: sets.reps,
      weightG: sets.weightG,
      durationS: sets.durationS,
      distanceMm: sets.distanceMm,
    })
    .from(sets)
    .orderBy(asc(sets.loggedAt))
  // Rows read for this alone: dated as a set is read, in place.
  const flow = logs.map((l) => Object.assign(l, { loggedAt: l.loggedAt.toISOString() }))
  if (session.dayId === null) return restOf(null, flow)
  return restOf(await dayOf(tx, caller, session.workoutId, session.dayId), flow)
}

/** The day as `restOf` reads it: entries, their rests, their sets' kinds, which can be logged. */
async function dayOf(tx: Transaction, caller: Caller, workoutId: string | null, dayId: string) {
  const plan = planEntries(caller, workoutId)
  const exercises = visibleExercises(caller)
  const entries = await tx
    .select({
      id: plan.id,
      index: plan.index,
      supersetGroup: plan.supersetGroup,
      restSeconds: plan.restSeconds,
      seen: exercises.id,
    })
    .from(plan)
    .leftJoin(exercises, eq(exercises.id, plan.exerciseId))
    .where(eq(plan.dayId, dayId))
  const sets = visibleWorkoutSets(caller)
  const kinds =
    entries.length === 0
      ? []
      : await tx
          .select({ entryId: sets.entryId, index: sets.index, isWarmup: sets.isWarmup })
          .from(sets)
          .where(
            inArray(
              sets.entryId,
              entries.map((e) => e.id),
            ),
          )
  return {
    entries: entries.map((e) => ({
      id: e.id,
      index: e.index,
      supersetGroup: e.supersetGroup,
      restSeconds: e.restSeconds,
      // Out of reach, nothing can be logged against it: it is never next.
      exercise: e.seen === null ? null : {},
      sets: kinds
        .filter((s) => s.entryId === e.id)
        .map((s) => ({ index: s.index, isWarmup: s.isWarmup, target: NO_TARGET })),
    })),
  }
}
