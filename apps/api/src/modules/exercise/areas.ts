import { eq, inArray } from 'drizzle-orm'
import { type Area, type LoggedExercise, type MuscleSlug, areaOf } from '@cedo/contract'
import { db } from '../../db/client.ts'
import type { AccessContext } from '../../db/ownable.ts'
import { visibleExerciseMuscles, visibleExercises } from '../../db/visible.ts'

/**
 * An exercise's body area (ADR-0033) is read off its muscles as the reader sees them, in one query
 * for all the exercises asked about, never one per exercise. An exercise out of reach has no
 * muscles in their relation — the muscles carry their exercise's owner — so no area either.
 */

interface Loaded {
  readonly exerciseId: string
  readonly muscle: MuscleSlug
  readonly loadPct: number
}

/** Each exercise's muscle loads, gathered from one row per muscle. */
function loadsBy(rows: readonly Loaded[]): Map<string, Loaded[]> {
  const loads = new Map<string, Loaded[]>()
  for (const r of rows) loads.set(r.exerciseId, [...(loads.get(r.exerciseId) ?? []), r])
  return loads
}

/** The muscle loads of each of these exercises the reader can see, each found by its key. */
export async function musclesOf(
  reader: AccessContext,
  exerciseIds: readonly string[],
): Promise<ReadonlyMap<string, readonly Loaded[]>> {
  if (exerciseIds.length === 0) return new Map()
  const muscles = visibleExerciseMuscles(reader)
  return loadsBy(
    await db
      .select({
        exerciseId: muscles.exerciseId,
        muscle: muscles.muscleSlug,
        loadPct: muscles.loadPct,
      })
      .from(muscles)
      .where(inArray(muscles.exerciseId, [...new Set(exerciseIds)])),
  )
}

/** The area of each of these exercises the reader can see. */
export async function areasOf(
  reader: AccessContext,
  exerciseIds: readonly string[],
): Promise<ReadonlyMap<string, Area>> {
  return new Map(
    [...(await musclesOf(reader, exerciseIds))].flatMap(([id, loads]) => {
      const area = areaOf(loads)
      return area === null ? [] : [[id, area] as const]
    }),
  )
}

/**
 * Each of these exercises as a log names it — its name, how it is measured, its area — those the
 * reader can still see: one out of reach is missing, and its sets read "Unavailable exercise". Its
 * muscles LEFT joined, so one saved without any is still named, with no area.
 */
export async function loggedExercises(
  reader: AccessContext,
  exerciseIds: readonly string[],
): Promise<ReadonlyMap<string, LoggedExercise>> {
  if (exerciseIds.length === 0) return new Map()
  const exercises = visibleExercises(reader)
  const muscles = visibleExerciseMuscles(reader)
  const rows = await db
    .select({
      exerciseId: exercises.id,
      name: exercises.name,
      tracking: exercises.tracking,
      muscle: muscles.muscleSlug,
      loadPct: muscles.loadPct,
    })
    .from(exercises)
    .leftJoin(muscles, eq(muscles.exerciseId, exercises.id))
    .where(inArray(exercises.id, [...new Set(exerciseIds)]))
  const loads = loadsBy(
    rows.flatMap((r) =>
      r.muscle === null || r.loadPct === null
        ? []
        : [{ exerciseId: r.exerciseId, muscle: r.muscle, loadPct: r.loadPct }],
    ),
  )
  return new Map(
    rows.map((r) => [
      r.exerciseId,
      { name: r.name, tracking: r.tracking, area: areaOf(loads.get(r.exerciseId) ?? []) },
    ]),
  )
}
