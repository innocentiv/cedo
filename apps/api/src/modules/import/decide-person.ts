import {
  AthleteEquipmentInput,
  type BackupPerson,
  BirthYear,
  NOTES_PER_ATHLETE,
  WeighInInput,
  type WeightUnit,
} from '@cedo/contract'
import { checked } from './checked.ts'
import { fresh } from './fresh.ts'
import type { PersonThere } from './read-person.ts'

/** What an import does with what is kept about the person. Pure, as all of `decide.ts` is. */

export interface About {
  readonly weighIns: BackupPerson['weighIns']
  readonly notes: BackupPerson['notes']
  /** How many notes are past what anyone keeps. */
  readonly noRoom: number
  readonly settings: {
    readonly weightUnit?: WeightUnit
    readonly birthYear?: number
    readonly equipment?: AthleteEquipmentInput
  }
}

/** What is kept about them, and what they say once: each only where the account has nothing. */
export function aboutThem(person: BackupPerson | null, there: PersonThere): About {
  if (person === null) return { weighIns: [], notes: [], noRoom: 0, settings: {} }
  const weighIns = fresh(person.weighIns, there.weighInDays, (w) => w.day)
  for (const { day, weightG } of weighIns)
    checked(WeighInInput, { day, weightG }, ['weighIns', day])
  // Newest first, whatever the file's order: it is the oldest there is no room for.
  const notes = fresh(person.notes, there.notes, (n) => n.text).toSorted(
    (a, b) => new Date(b.writtenAt).getTime() - new Date(a.writtenAt).getTime(),
  )
  const room = Math.max(0, NOTES_PER_ATHLETE - there.noteCount)
  const unread = there.sessions.size === 0 && there.weighInDays.size === 0
  return {
    weighIns,
    notes: notes.slice(0, room),
    noRoom: Math.max(0, notes.length - room),
    settings: {
      ...(unread && person.weightUnit !== there.weightUnit && { weightUnit: person.weightUnit }),
      ...(there.birthYear === null &&
        person.birthYear !== null && {
          birthYear: checked(BirthYear, person.birthYear, ['birthYear']),
        }),
      ...(!there.equipment.described &&
        person.equipment.described && {
          equipment: checked(AthleteEquipmentInput, { items: person.equipment.items }, [
            'equipment',
          ]),
        }),
    },
  }
}
