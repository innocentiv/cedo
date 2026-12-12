import { and, asc, desc, eq } from 'drizzle-orm'
import { type NextDay, areaOf, muscleSets, nextDayOf } from '@cedo/contract'
import { db } from '../../db/client.ts'
import { workoutSessions } from '../../db/schema.ts'
import { visibleWorkoutDays, visibleWorkouts } from '../../db/visible.ts'
import type { Caller } from '../../plugins/auth.ts'
import { musclesOf } from '../exercise/areas.ts'
import { targetsForDay } from '../progression/service.ts'
import { type Training, own, sessionsOf } from '../coaching/training.ts'

/**
 * The current workout — the one the latest session followed a day of, of those the reader can still
 * see: a plan out of reach cannot be started — and its next day (GLOSSARY.md, "Next day"), each
 * entry as Today shows it.
 */
export async function nextDay(caller: Caller): Promise<NextDay | null> {
  const training = own(caller)
  const workouts = visibleWorkouts(caller)
  const [current] = await db
    .select({ id: workouts.id, name: workouts.name })
    .from(workoutSessions)
    .innerJoin(workouts, eq(workouts.id, workoutSessions.workoutId))
    .where(sessionsOf(training))
    .orderBy(desc(workoutSessions.startedAt), desc(workoutSessions.id))
    .limit(1)
  if (current === undefined) return null

  const days = visibleWorkoutDays(caller)
  const day = nextDayOf(
    await db
      .select({ id: days.id, name: days.name })
      .from(days)
      .where(eq(days.workoutId, current.id))
      .orderBy(asc(days.index)),
    await lastDayTrained(caller, training, current.id),
  )
  // A saved plan has a day at least (`WorkoutPlanInput`), and a workout is current only once one
  // of its days was trained: never undefined while the plan stays valid.
  if (day === undefined) return null
  return {
    workoutId: current.id,
    workoutName: current.name,
    dayId: day.id,
    dayName: day.name,
    ...(await entriesOf(caller, current.id, day.id)),
  }
}

/**
 * The latest day of `workoutId` trained that is still in it. A day removed from the plan leaves its
 * sessions behind with no day, so they are passed over: the plan goes on from the day before it.
 */
async function lastDayTrained(
  caller: Caller,
  training: Training,
  workoutId: string,
): Promise<string | null> {
  const days = visibleWorkoutDays(caller)
  const [last] = await db
    .select({ id: days.id })
    .from(workoutSessions)
    .innerJoin(days, eq(days.id, workoutSessions.dayId))
    .where(and(sessionsOf(training), eq(workoutSessions.workoutId, workoutId)))
    .orderBy(desc(workoutSessions.startedAt), desc(workoutSessions.id))
    .limit(1)
  return last?.id ?? null
}

/**
 * A day's entries in plan order — those whose exercise the reader can still see, as its targets
 * are (`targetsForDay`) — each with its area, its working sets and its target; and what the day
 * works, by those working sets (`muscleSets`).
 */
async function entriesOf(
  caller: Caller,
  workoutId: string,
  dayId: string,
): Promise<Pick<NextDay, 'entries' | 'muscleSets'>> {
  const targets = await targetsForDay(caller, workoutId, dayId)
  const loads = await musclesOf(
    caller,
    targets.map((t) => t.exerciseId),
  )
  return {
    entries: targets.map((t) => ({
      entryId: t.entryId,
      name: t.exerciseName,
      tracking: t.tracking,
      area: areaOf(loads.get(t.exerciseId) ?? []),
      sets: t.working.length,
      target: t.target,
    })),
    muscleSets: muscleSets(
      targets.map((t) => ({ muscles: loads.get(t.exerciseId) ?? [], sets: t.working.length })),
    ),
  }
}
