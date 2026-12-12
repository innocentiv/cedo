import type { MuscleSets, WorkoutSummary } from '@cedo/contract'
import type { WorkoutRow } from '../../db/visible.ts'
import type { Caller } from '../../plugins/auth.ts'
import { ownableFieldsOf } from '../ownable/service.ts'

export function toSummary(
  row: WorkoutRow,
  counted: { readonly dayCount: number; readonly muscleSets: MuscleSets[] },
  isFavourite: boolean,
  caller: Caller,
): WorkoutSummary {
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    dayCount: counted.dayCount,
    version: row.version,
    muscleSets: counted.muscleSets,
    ...ownableFieldsOf(row, isFavourite, caller),
  }
}
