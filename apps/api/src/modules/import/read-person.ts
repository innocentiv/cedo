import { eq } from 'drizzle-orm'
import type { AthleteEquipment, WeightUnit } from '@cedo/contract'
import type { Database, Transaction } from '../../db/client.ts'
import { users, workoutSessions } from '../../db/schema.ts'
import { notFound } from '../../lib/error.ts'
import type { Caller } from '../../plugins/auth.ts'
import { own, sessionsOf } from '../coaching/training.ts'
import { heldBy } from '../equipment/held.ts'
import * as NoteService from '../note/service.ts'
import * as WeighInService from '../weigh-in/service.ts'

/** What an account holds of its person already, of what a backup would bring. */
export interface PersonThere {
  /** By the millisecond they started: a file says no finer. */
  readonly sessions: ReadonlyMap<number, string>
  readonly weighInDays: ReadonlySet<string>
  readonly notes: ReadonlySet<string>
  readonly noteCount: number
  readonly weightUnit: WeightUnit
  readonly birthYear: number | null
  readonly equipment: AthleteEquipment
}

/**
 * The person's row first: locked, by an import, so that two at once take turns and the second finds
 * what the first brought.
 */
export async function personThere(
  on: Database | Transaction,
  caller: Caller,
  { lock }: { readonly lock: boolean },
): Promise<PersonThere> {
  const training = own(caller)
  const person = on
    .select({ weightUnit: users.weightUnit, birthYear: users.birthYear })
    .from(users)
    .where(eq(users.id, caller.userId))
  const [account] = await (lock ? person.for('update') : person)
  if (account === undefined) throw notFound('account')

  const sessions = await on
    .select({ id: workoutSessions.id, startedAt: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(sessionsOf(training))
  const weighIns = await WeighInService.list(training, on)
  const notes = await NoteService.list(training, on)
  return {
    ...account,
    sessions: new Map(sessions.map((s) => [s.startedAt.getTime(), s.id])),
    weighInDays: new Set(weighIns.map((w) => w.day)),
    notes: new Set(notes.map((n) => n.text)),
    noteCount: notes.length,
    equipment: await heldBy(caller.userId, on),
  }
}
