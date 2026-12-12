import { and, count, eq, inArray, not } from 'drizzle-orm'
import { type MuscleSets, muscleSets } from '@cedo/contract'
import { db } from '../../db/client.ts'
import type { AccessContext } from '../../db/ownable.ts'
import { visibleWorkoutDays, visibleWorkoutEntries, visibleWorkoutSets } from '../../db/visible.ts'
import { groupBy } from '../../lib/keyset.ts'
import { musclesOf } from '../exercise/areas.ts'

/**
 * What each of these workouts works, as planned: its working sets per muscle over every day, most
 * first (`muscleSets`) — what the plans list draws each plan's areas from. A page in TWO queries,
 * never one per workout: working sets counted per workout and exercise, then those exercises'
 * muscles, each found by its key. Warm-ups are not work (docs/adr/0012-progression-rules.md); an
 * exercise out of reach adds no muscles, as on the next day and the session (ADR-0033).
 */
export async function plannedWork(
  reader: AccessContext,
  workoutIds: readonly string[],
): Promise<ReadonlyMap<string, MuscleSets[]>> {
  if (workoutIds.length === 0) return new Map()
  const days = visibleWorkoutDays(reader)
  const entries = visibleWorkoutEntries(reader)
  const sets = visibleWorkoutSets(reader)
  const perExercise = await db
    .select({ workoutId: days.workoutId, exerciseId: entries.exerciseId, sets: count() })
    .from(sets)
    .innerJoin(entries, eq(entries.id, sets.entryId))
    .innerJoin(days, eq(days.id, entries.dayId))
    .where(and(inArray(days.workoutId, [...workoutIds]), not(sets.isWarmup)))
    .groupBy(days.workoutId, entries.exerciseId)
  const loads = await musclesOf(
    reader,
    perExercise.map((e) => e.exerciseId),
  )
  return new Map(
    [...groupBy(perExercise, (e) => e.workoutId)].map(([id, exercises]) => [
      id,
      muscleSets(exercises.map((e) => ({ muscles: loads.get(e.exerciseId) ?? [], sets: e.sets }))),
    ]),
  )
}
