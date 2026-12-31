import { asc, eq, inArray } from 'drizzle-orm'
import { type Database, type Transaction, db } from '../../db/client.ts'
import {
  type WorkoutRow,
  visibleWorkoutDays,
  visibleWorkoutEntries,
  visibleWorkoutSets,
} from '../../db/visible.ts'
import { groupBy } from '../../lib/keyset.ts'
import type { Caller } from '../../plugins/auth.ts'
import { workoutLifecycle } from './lifecycle.ts'

/**
 * The workouts of a person's backup (ADR-0036), each with its plan as rows: many plans whole, in
 * FOUR queries whatever their number, where `hydratePlan` reads one with every exercise on it.
 */

export async function plansOf(
  caller: Caller,
  workoutIds: readonly string[],
  /** An import's transaction, when it is one reading. */
  on: Database | Transaction = db,
) {
  const days = visibleWorkoutDays(caller)
  const entries = visibleWorkoutEntries(caller)
  const sets = visibleWorkoutSets(caller)
  const ofThese = inArray(days.workoutId, [...workoutIds])
  const [dayRows, entryRows, setRows] = await Promise.all([
    on
      .select({ id: days.id, workoutId: days.workoutId, name: days.name })
      .from(days)
      .where(ofThese)
      .orderBy(asc(days.index)),
    on
      .select({ entry: entries._.selectedFields })
      .from(entries)
      .innerJoin(days, eq(days.id, entries.dayId))
      .where(ofThese)
      .orderBy(asc(entries.index)),
    on
      .select({ set: sets._.selectedFields })
      .from(sets)
      .innerJoin(entries, eq(entries.id, sets.entryId))
      .innerJoin(days, eq(days.id, entries.dayId))
      .where(ofThese)
      .orderBy(asc(sets.index)),
  ])
  const setsByEntry = groupBy(
    setRows,
    ({ set }) => set.entryId,
    ({ set }) => set,
  )
  const entriesByDay = groupBy(
    entryRows,
    ({ entry }) => entry.dayId,
    ({ entry }) => Object.assign(entry, { sets: setsByEntry.get(entry.id) ?? [] }),
  )
  return groupBy(
    dayRows,
    (day) => day.workoutId,
    (day) => ({ ...day, entries: entriesByDay.get(day.id) ?? [] }),
  )
}

export type PlanDays = NonNullable<ReturnType<Awaited<ReturnType<typeof plansOf>>['get']>>

export interface KeptWorkout {
  readonly row: WorkoutRow
  readonly isFavourite: boolean
  readonly days: PlanDays
}

export async function keptWorkouts(
  caller: Caller,
  which: Parameters<typeof workoutLifecycle.getKept>[1],
): Promise<KeptWorkout[]> {
  const kept = await workoutLifecycle.getKept(caller, which)
  if (kept.length === 0) return []
  const plans = await plansOf(
    caller,
    kept.map((w) => w.row.id),
  )
  return kept.map((w) => Object.assign(w, { days: plans.get(w.row.id) ?? [] }))
}
