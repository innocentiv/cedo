import type { TrackingMode, WorkoutPlanInput } from '@cedo/contract'
import type { Transaction } from '../../db/client.ts'
import { workoutDays, workoutEntries, workoutSets, workouts } from '../../db/schema.ts'
import { inChunks } from '../../lib/chunks.ts'
import type { Caller } from '../../plugins/auth.ts'
import { required, setsFor } from './plan-rows.ts'
import { assertAssistanceAllowed, assertRulesFit } from './references.ts'

/** A workout to be written under ids already chosen: its own, and its plan's days' and entries'. */
export interface ImportedWorkout {
  readonly id: string
  readonly name: string
  readonly notes: string | null
  /** Empty for a workout nobody had planned yet, which a plan save would refuse. */
  readonly days: WorkoutPlanInput['days']
}

/**
 * A backup's workouts, into the caller's own group, in an import's transaction (ADR-0036): held to
 * what a plan save is, `tracking` saying how each of their exercises is measured. Whatever their
 * number, a statement a table, not a plan: `writePlan` compares one with what it replaces, and here
 * there is nothing to replace.
 */
export async function insertWorkouts(
  tx: Transaction,
  caller: Caller,
  imported: readonly ImportedWorkout[],
  tracking: ReadonlyMap<string, TrackingMode>,
): Promise<void> {
  for (const plan of imported) {
    assertAssistanceAllowed(plan, tracking)
    assertRulesFit(plan, tracking)
  }
  const ownerGroupId = caller.personalGroupId
  await inChunks(imported, async (chunk) => {
    await tx.insert(workouts).values(
      chunk.map(({ id, name, notes }) => ({
        id,
        name,
        notes,
        ownerGroupId,
        createdBy: caller.userId,
      })),
    )
  })
  const { days, entries, sets } = planRows(imported, ownerGroupId)
  await inChunks(days, async (chunk) => await tx.insert(workoutDays).values(chunk))
  await inChunks(entries, async (chunk) => await tx.insert(workoutEntries).values(chunk))
  await inChunks(sets, async (chunk) => await tx.insert(workoutSets).values(chunk))
}

/** Every row of these plans, each level naming the one above by the id chosen for it. */
function planRows(imported: readonly ImportedWorkout[], ownerGroupId: string) {
  const days = imported.flatMap((workout) =>
    workout.days.map((day, index) => ({
      id: required(day.id, `day ${index}`),
      workoutId: workout.id,
      ownerGroupId,
      index,
      name: day.name,
      entries: day.entries,
    })),
  )
  const entries = days.flatMap((day) =>
    day.entries.map((entry, index) => ({
      id: required(entry.id, `entry ${index}`),
      dayId: day.id,
      ownerGroupId,
      index,
      exerciseId: entry.exerciseId,
      supersetGroup: entry.supersetGroup,
      restSeconds: entry.restSeconds,
      cue: entry.cue,
      progression: entry.progression,
      sets: setsFor(entry, required(entry.id, `entry ${index}`), ownerGroupId),
    })),
  )
  return {
    days: days.map(({ entries: _entries, ...row }) => row),
    entries: entries.map(({ sets: _sets, ...row }) => row),
    sets: entries.flatMap((entry) => entry.sets),
  }
}
