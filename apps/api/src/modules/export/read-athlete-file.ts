import { eq } from 'drizzle-orm'
import type { AthleteEquipment, AthleteNote, WeighIn } from '@cedo/contract'
import { db } from '../../db/client.ts'
import { users } from '../../db/schema.ts'
import type { Training } from '../coaching/training.ts'
import * as EquipmentService from '../equipment/service.ts'
import * as NoteService from '../note/service.ts'
import * as WeighInService from '../weigh-in/service.ts'

/** What is kept about an athlete besides their training (GLOSSARY.md, "Athlete’s file"), newest first. */
export interface AthleteFile {
  readonly weighIns: readonly WeighIn[]
  readonly notes: readonly AthleteNote[]
  readonly birthYear: number | null
  readonly equipment: AthleteEquipment
}

export async function readAthleteFile(training: Training): Promise<AthleteFile> {
  const [weighIns, notes, equipment, [person]] = await Promise.all([
    WeighInService.list(training),
    NoteService.list(training),
    EquipmentService.read(training),
    db.select({ birthYear: users.birthYear }).from(users).where(eq(users.id, training.athleteId)),
  ])
  return { weighIns, notes, equipment, birthYear: person?.birthYear ?? null }
}
