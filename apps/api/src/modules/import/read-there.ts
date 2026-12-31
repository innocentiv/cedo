import type { Backup } from '@cedo/contract'
import type { Database, Transaction } from '../../db/client.ts'
import type { Caller } from '../../plugins/auth.ts'
import { pinnedBy } from '../ownable/pinned.ts'
import { steppedEntries } from '../progression/stepped.ts'
import { type ThereWorkout, exercisesThere, firstOf, workoutsThere } from './read-library.ts'
import { type PersonThere, personThere } from './read-person.ts'

/**
 * What an account has already, of what a backup holds (ADR-0036): the reads an import is decided on.
 * On the import's own transaction, under the person's row lock, or on none for its preview.
 */
export interface There extends PersonThere {
  /** By what each is known by (`sameExercise`, `sameWorkout`), as is what they have pinned. */
  readonly exercises: ReadonlyMap<string, { readonly id: string }>
  readonly workouts: ReadonlyMap<string, ThereWorkout>
  readonly pinned: { readonly exercise: ReadonlySet<string>; readonly workout: ReadonlySet<string> }
  readonly workoutNames: ReadonlySet<string>
  readonly stepped: ReadonlySet<string>
}

const names = (named: readonly { readonly name: string }[]): string[] => [
  ...new Set(named.map((n) => n.name)),
]

/** Known by what it is, not which: of two alike, one pinned is that one pinned. */
const known = (
  rows: readonly { readonly id: string; readonly identity: string }[],
  ids: ReadonlySet<string>,
): ReadonlySet<string> => new Set(rows.filter((r) => ids.has(r.id)).map((r) => r.identity))

export async function readThere(
  on: Database | Transaction,
  caller: Caller,
  file: Backup,
  options: { readonly lock: boolean },
): Promise<There> {
  // First, for its lock: everything after it is read once nobody else is importing.
  const person = await personThere(on, caller, options)
  const exercises = await exercisesThere(on, caller, names(file.exercises))
  const workouts = await workoutsThere(on, caller, names(file.workouts))
  return {
    ...person,
    exercises: firstOf(exercises),
    workouts: firstOf(workouts),
    pinned: {
      exercise: known(exercises, await pinnedBy(on, caller, 'exercise')),
      workout: known(workouts, await pinnedBy(on, caller, 'workout')),
    },
    workoutNames: new Set(workouts.map((w) => w.name)),
    stepped: await steppedEntries(on, caller),
  }
}
