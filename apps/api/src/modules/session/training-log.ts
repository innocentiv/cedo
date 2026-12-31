import { asc, desc, eq, and, isNotNull } from 'drizzle-orm'
import { db } from '../../db/client.ts'
import { workoutSessions } from '../../db/schema.ts'
import { visibleExercises, visibleWorkoutDays, visibleWorkouts } from '../../db/visible.ts'
import { groupBy } from '../../lib/keyset.ts'
import { type Training, sessionsOf } from '../coaching/training.ts'
import { setsOf } from './sets-of.ts'
import { totalsFor } from './totals.ts'

/**
 * The training log (GLOSSARY.md): every set of a training's finished sessions, oldest first — read
 * whole, for an export (ADR-0036). A session in progress is not in it: it has not happened yet.
 *
 * Every name is LEFT JOINed from its visible relation: the sets are the athlete's for good, and what
 * they were called is not (docs/03-domain-model.md).
 */

async function finishedSessions(training: Training) {
  const workouts = visibleWorkouts(training.reader)
  const days = visibleWorkoutDays(training.reader)
  return await db
    .select({
      id: workoutSessions.id,
      workoutId: workoutSessions.workoutId,
      startedAt: workoutSessions.startedAt,
      endedAt: workoutSessions.endedAt,
      notes: workoutSessions.notes,
      workoutName: workouts.name,
      dayName: days.name,
    })
    .from(workoutSessions)
    .leftJoin(workouts, eq(workouts.id, workoutSessions.workoutId))
    .leftJoin(days, eq(days.id, workoutSessions.dayId))
    .where(and(sessionsOf(training), isNotNull(workoutSessions.endedAt)))
    // As the index has it, walked backwards by whoever wants the oldest first.
    .orderBy(desc(workoutSessions.startedAt), desc(workoutSessions.id))
}

/** Every set of theirs, as done: one of a session in progress finds no session to be in, below. */
async function everySet(training: Training) {
  const sets = setsOf(training)
  const exercises = visibleExercises(training.reader)
  return await db
    .select({
      sessionId: sets.sessionId,
      exerciseId: sets.exerciseId,
      exercise: exercises.name,
      isWarmup: sets.isWarmup,
      weightG: sets.weightG,
      reps: sets.reps,
      reserve: sets.reserve,
      durationS: sets.durationS,
      distanceMm: sets.distanceMm,
    })
    .from(sets)
    .leftJoin(exercises, eq(exercises.id, sets.exerciseId))
    .orderBy(asc(sets.loggedAt), asc(sets.setIndex))
}

export type LoggedSet = Awaited<ReturnType<typeof everySet>>[number]

export interface LoggedSession {
  readonly session: Awaited<ReturnType<typeof finishedSessions>>[number]
  readonly sets: readonly LoggedSet[]
  readonly workingSets: number
  readonly liftedG: number
}

/** In a fixed number of reads, however long the history. */
export async function trainingLog(training: Training): Promise<LoggedSession[]> {
  const [sessions, sets] = await Promise.all([finishedSessions(training), everySet(training)])
  const totals = await totalsFor(
    training.reader,
    sessions.map((s) => s.id),
  )
  const setsBySession = groupBy(sets, (set) => set.sessionId)
  return sessions.toReversed().map((session) => ({
    session,
    sets: setsBySession.get(session.id) ?? [],
    workingSets: totals.get(session.id)?.sets ?? 0,
    liftedG: totals.get(session.id)?.lifted ?? 0,
  }))
}
