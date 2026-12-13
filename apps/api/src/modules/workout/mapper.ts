import type { MuscleSets, Workout, WorkoutSummary } from '@cedo/contract'
import type { WorkoutRow } from '../../db/visible.ts'
import type { Caller } from '../../plugins/auth.ts'
import { ownableFieldsOf } from '../ownable/service.ts'

/** What a plan says of itself, listed or whole: a summary adds what it works, a plan its days. */
export type WorkoutHead = Omit<Workout, 'days'>

export function toHead(
  row: WorkoutRow,
  dayCount: number,
  isFavourite: boolean,
  caller: Caller,
): WorkoutHead {
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    dayCount,
    version: row.version,
    ...ownableFieldsOf(row, isFavourite, caller),
  }
}

/** A plan as the list shows it: its head, and what it works. */
export const toSummary = (head: WorkoutHead, muscleSets: MuscleSets[]): WorkoutSummary => ({
  ...head,
  muscleSets,
})
