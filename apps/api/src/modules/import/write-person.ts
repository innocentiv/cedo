import { eq } from 'drizzle-orm'
import type { Transaction } from '../../db/client.ts'
import { users } from '../../db/schema.ts'
import type { Caller } from '../../plugins/auth.ts'
import { own } from '../coaching/training.ts'
import * as EquipmentService from '../equipment/service.ts'
import * as NoteService from '../note/service.ts'
import * as WeighInService from '../weigh-in/service.ts'
import type { About } from './decide-person.ts'

/** What an import brings about the person. Answers the caller as they now are: their unit may be new. */
export async function writePerson(tx: Transaction, caller: Caller, about: About): Promise<Caller> {
  const training = own(caller)
  const { equipment, ...said } = about.settings
  if (Object.keys(said).length > 0)
    await tx.update(users).set(said).where(eq(users.id, caller.userId))
  if (equipment !== undefined) await EquipmentService.replaceIn(tx, caller, equipment)
  await WeighInService.addImported(tx, training, about.weighIns)
  await NoteService.addImported(tx, training, about.notes)
  return { ...caller, weightUnit: said.weightUnit ?? caller.weightUnit }
}
