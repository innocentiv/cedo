import { inArray } from 'drizzle-orm'
import {
  EntryCue,
  type Progression,
  Progression as ProgressionSchema,
  type TrackingMode,
  type WorkoutSetInput,
} from '@cedo/contract'
import type { Database, Transaction } from '../../db/client.ts'
import { groups } from '../../db/schema.ts'
import { visibleExercises, visibleWorkouts } from '../../db/visible.ts'
import type { Caller } from '../../plugins/auth.ts'
import { ownedByLibrary } from '../group/library.ts'
import { type PlanDays, plansOf } from '../workout/kept.ts'

/** Which exercises and workouts of a backup an account can see already, and what makes two one. */

type On = Database | Transaction

/** An exercise is the one a file means when they have one name and are measured alike. */
export const sameExercise = (e: { readonly name: string; readonly tracking: TrackingMode }) =>
  JSON.stringify([e.name, e.tracking])

interface PlannedEntry {
  readonly supersetGroup: string | null
  readonly restSeconds: number | null
  readonly cue: string | null
  readonly progression: Progression
  readonly sets: readonly WorkoutSetInput[]
}

/**
 * A cue as it is saved now: one line. Those saved before it was are compared as a backup reads them,
 * or a person's own backup would bring a second copy of the workout beside the first.
 */
const asSaved = (cue: string | null): string | null => {
  const read = EntryCue.safeParse(cue)
  return read.success ? read.data : cue
}

/** A workout is the one a file means when its name, notes and whole plan are the same. */
export const sameWorkout = <E extends PlannedEntry>(
  workout: {
    readonly name: string
    readonly notes: string | null
    readonly days: readonly { readonly name: string; readonly entries: readonly E[] }[]
  },
  exerciseOf: (entry: E) => string | undefined,
): string =>
  JSON.stringify([
    workout.name,
    workout.notes,
    workout.days.map((day) => [
      day.name,
      day.entries.flatMap((entry) => {
        const exercise = exerciseOf(entry)
        // Out of the person's reach: a backup leaves it out, so it is no difference.
        if (exercise === undefined) return []
        const { supersetGroup, restSeconds, cue, progression, sets } = entry
        return [
          [
            exercise,
            supersetGroup,
            restSeconds,
            asSaved(cue),
            // As the schema writes it: JSONB keeps its settings in an order of its own.
            ProgressionSchema.parse(progression),
            sets.map((s) => [
              s.isWarmup,
              s.targetReps,
              s.targetWeightG,
              s.targetReserve,
              s.targetDurationS,
              s.targetDistanceMm,
            ]),
          ],
        ]
      }),
    ]),
  ])

/** A workout the account has, its entries only those whose exercise can be seen. */
export interface ThereWorkout {
  readonly id: string
  readonly days: PlanDays
}

/** Of several alike, the person's own, then the library's, then one shared with them. */
const byOwner = (caller: Caller) => {
  const rank = (row: { readonly ownerGroupId: string; readonly library: string | null }) =>
    row.ownerGroupId === caller.personalGroupId ? 0 : row.library === null ? 2 : 1
  return (
    a: { readonly id: string; readonly ownerGroupId: string; readonly library: string | null },
    b: { readonly id: string; readonly ownerGroupId: string; readonly library: string | null },
  ) => rank(a) - rank(b) || a.id.localeCompare(b.id)
}

/** The first of each identity, of rows best first. */
export function firstOf<T extends { readonly identity: string }>(
  rows: readonly T[],
): ReadonlyMap<string, T> {
  const first = new Map<string, T>()
  for (const row of rows) if (!first.has(row.identity)) first.set(row.identity, row)
  return first
}

/** The exercises of these names, best first, each with what it is known by. */
export async function exercisesThere(on: On, caller: Caller, names: readonly string[]) {
  if (names.length === 0) return []
  const visible = visibleExercises(caller)
  const rows = await on
    .select({
      id: visible.id,
      name: visible.name,
      tracking: visible.tracking,
      ownerGroupId: visible.ownerGroupId,
      library: groups.id,
    })
    .from(visible)
    .leftJoin(groups, ownedByLibrary(visible.ownerGroupId))
    .where(inArray(visible.name, [...names]))
  return rows.toSorted(byOwner(caller)).map((row) => ({ id: row.id, identity: sameExercise(row) }))
}

export async function workoutsThere(on: On, caller: Caller, names: readonly string[]) {
  if (names.length === 0) return []
  const visible = visibleWorkouts(caller)
  const rows = await on
    .select({
      id: visible.id,
      name: visible.name,
      notes: visible.notes,
      ownerGroupId: visible.ownerGroupId,
      library: groups.id,
    })
    .from(visible)
    .leftJoin(groups, ownedByLibrary(visible.ownerGroupId))
    .where(inArray(visible.name, [...names]))
  if (rows.length === 0) return []
  const plans = await plansOf(
    caller,
    rows.map((r) => r.id),
    on,
  )
  const exercises = await seenExercises(on, caller, [...plans.values()].flat())
  return rows.toSorted(byOwner(caller)).map((row) => {
    const days = (plans.get(row.id) ?? []).map((day) =>
      Object.assign(day, { entries: day.entries.filter((e) => exercises.has(e.exerciseId)) }),
    )
    const identity = sameWorkout({ name: row.name, notes: row.notes, days }, (e) =>
      exercises.get(e.exerciseId),
    )
    return { id: row.id, name: row.name, days, identity }
  })
}

/** Which exercise each of these plans' entries is, of those the person can see. */
async function seenExercises(on: On, caller: Caller, days: PlanDays) {
  const ids = [...new Set(days.flatMap((d) => d.entries.map((e) => e.exerciseId)))]
  if (ids.length === 0) return new Map<string, string>()
  const visible = visibleExercises(caller)
  const rows = await on
    .select({ id: visible.id, name: visible.name, tracking: visible.tracking })
    .from(visible)
    .where(inArray(visible.id, ids))
  return new Map(rows.map((e) => [e.id, sameExercise(e)]))
}
