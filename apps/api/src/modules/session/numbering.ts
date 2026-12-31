import { eq } from 'drizzle-orm'
import { type LogSetInput, MAX_SET_INDEX, nextSetIndex } from '@cedo/contract'
import type { Transaction } from '../../db/client.ts'
import { invalid } from '../../lib/error.ts'
import type { Caller } from '../../plugins/auth.ts'
import { setsIn } from './sets-in.ts'

/**
 * How the server numbers a set: within its series (GLOSSARY.md, "Series"), by the contract's
 * `nextSetIndex` — one rule for the app and for an AI, which send no number of their own.
 */

/** A series holds at most `MAX_SET_INDEX + 1` sets; the next past that is refused, not stored. */
function checked(next: number): number {
  if (next > MAX_SET_INDEX) throw invalid(`A series holds at most ${MAX_SET_INDEX + 1} sets`)
  return next
}

/** A whole new session's sets, each numbered within its series in the order sent. */
export function numberedInOrder<S extends LogSetInput>(
  sets: readonly S[],
): (S & { setIndex: number })[] {
  const numbered: (S & { setIndex: number })[] = []
  // The last of each series is its highest: all `nextSetIndex` needs, however long the session.
  const last = new Map<string, S & { setIndex: number }>()
  for (const set of sets) {
    const series = set.entryId ?? set.exerciseId
    const before = last.get(series)
    const next = {
      ...set,
      setIndex: checked(nextSetIndex(before === undefined ? [] : [before], set)),
    }
    last.set(series, next)
    numbered.push(next)
  }
  return numbered
}

/**
 * The number `input` takes in its series, over the logs as the caller sees them: each with its plan
 * entry only while that entry is in the session's plan and within reach — `setsIn`, the relation
 * the session read uses, so the screen's "N done" and this number cannot disagree. A set whose
 * entry is gone or out of reach counts as logged with none.
 *
 * Called under the session's row lock, which is what keeps a number unique: two devices logging at
 * once are serialised there. Only this exercise's logs are read — a series never spans exercises,
 * because an entry's exercise is fixed (`assertLoggable` refuses a set naming another, and a plan
 * save turns a changed exercise into a new entry).
 */
export async function nextNumber(
  tx: Transaction,
  caller: Caller,
  session: { readonly id: string; readonly workoutId: string | null },
  input: LogSetInput,
): Promise<number> {
  const sets = setsIn(caller, session)
  const logged = await tx
    .select({ entryId: sets.entryId, exerciseId: sets.exerciseId, setIndex: sets.setIndex })
    .from(sets)
    .where(eq(sets.exerciseId, input.exerciseId))
  return checked(nextSetIndex(logged, input))
}
