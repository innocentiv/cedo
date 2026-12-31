import type { Backup } from '@cedo/contract'
import type { Database, Transaction } from '../../db/client.ts'
import type { Caller } from '../../plugins/auth.ts'
import { pinnedBy } from '../ownable/write.ts'
import { type ThereWorkout, exercisesThere, firstOf, workoutsThere } from './library-there.ts'
import { type PersonThere, personThere } from './person-there.ts'

/**
 * What an account has already, of what a backup holds (ADR-0036): the reads an import is decided on.
 * On the import's own transaction, under the person's row lock, or on none for its preview.
 */
export interface There extends PersonThere {
  readonly exercises: ReadonlyMap<string, string>
  readonly workouts: ReadonlyMap<string, ThereWorkout>
  readonly workoutNames: ReadonlySet<string>
  readonly pinned: { readonly exercise: ReadonlySet<string>; readonly workout: ReadonlySet<string> }
}

const names = (named: readonly { readonly name: string }[]): string[] => [
  ...new Set(named.map((n) => n.name)),
]

export async function readThere(
  on: Database | Transaction,
  caller: Caller,
  file: Backup,
  options: { readonly lock: boolean },
): Promise<There> {
  // First, for its lock: everything after it is read once nobody else is importing.
  const person = await personThere(on, caller, options)
  const workouts = await workoutsThere(on, caller, names(file.workouts))
  return {
    ...person,
    exercises: await exercisesThere(on, caller, names(file.exercises)),
    workouts: firstOf(
      workouts,
      (w) => w.identity,
      (w) => w,
    ),
    workoutNames: new Set(workouts.map((w) => w.name)),
    pinned: {
      exercise: await pinnedBy(on, caller, 'exercise'),
      workout: await pinnedBy(on, caller, 'workout'),
    },
  }
}
