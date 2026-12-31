import type { BackupPerson, BackupSession } from '@cedo/contract'
import type { ImportedStep, StepScope } from '../progression/service.ts'
import { numberedInOrder } from '../session/numbering.ts'
import type { ImportedSession } from '../session/write-imported.ts'
import { type Place, exerciseOf } from './decide-library.ts'

/** What an import does with a backup's sessions and steps. Pure, as all of `decide.ts` is. */

/** A person has one session at a time, so the instant it started says which it is. */
export const startOf = (session: { readonly startedAt: string | Date }): number =>
  new Date(session.startedAt).getTime()

/**
 * A session as it is to be written: onto the workout, exercises and entries it finds here. What was
 * done is held to what a log can hold, never to a rule about its exercise: that may have been
 * measured another way when the set was logged, and the set still happened.
 */
export function sessionOf(
  session: BackupSession,
  places: ReadonlyMap<string, Place>,
  exerciseIds: ReadonlyMap<string, string>,
): ImportedSession {
  const place = session.workout === null ? undefined : places.get(session.workout)
  const sets = session.sets.map(({ exercise, entry, ...done }) => {
    // An entry of the workout it followed, or it counts as logged with none — as a read has it.
    const planned = entry === null ? undefined : place?.entries.get(entry)
    return Object.assign(done, {
      exerciseId: planned?.exerciseId ?? exerciseOf(exerciseIds, exercise),
      entryId: planned?.id ?? null,
    })
  })
  return {
    id: crypto.randomUUID(),
    workoutId: place?.id ?? null,
    dayId: (session.day === null ? undefined : place?.days.get(session.day)) ?? null,
    startedAt: new Date(session.startedAt),
    endedAt: new Date(session.endedAt),
    notes: session.notes,
    sets: numberedInOrder(sets),
  }
}

/** The steps to be kept as they were (`Place.keepsSteps`); the others are taken again. */
export function stepsOf(
  { steps, sessions }: Pick<BackupPerson, 'steps' | 'sessions'>,
  places: ReadonlyMap<string, Place>,
  /** By when each started: those there already, and those being written. */
  sessionIds: ReadonlyMap<number, string>,
): ImportedStep[] {
  const kept = new Map(
    [...places.values()].flatMap((p) => (p.keepsSteps ? Array.from(p.entries) : [])),
  )
  const judged = new Map(sessions.map((s) => [s.key, s]))
  return steps.flatMap((step) => {
    const { kind, from, target, held, streak, against } = step
    const entryId = kept.get(step.entry)?.id
    const session = step.session === null ? undefined : judged.get(step.session)
    if (entryId === undefined) return []
    return [
      {
        entryId,
        sessionId: session === undefined ? null : (sessionIds.get(startOf(session)) ?? null),
        // The session's own start, which is what orders it among the others.
        takenAt: new Date(session?.startedAt ?? step.takenAt),
        kind,
        from,
        target,
        held,
        streak,
        against,
      },
    ]
  })
}

/** What is taken again: the entries the sessions trained where the person has steps, from the first. */
export function retakenBy(
  sessions: readonly ImportedSession[],
  places: ReadonlyMap<string, Place>,
): { readonly scope: StepScope | null; readonly workouts: readonly string[] } {
  const theirs = new Map(
    [...places.values()].flatMap((p) => (p.keepsSteps ? [] : [[p.id, p.name] as const])),
  )
  const onThem = sessions.filter((s) => s.workoutId !== null && theirs.has(s.workoutId))
  const entryIds = new Set(onThem.flatMap((s) => s.sets.flatMap((set) => set.entryId ?? [])))
  if (entryIds.size === 0) return { scope: null, workouts: [] }
  const first = Math.min(...onThem.map((s) => startOf(s)))
  return {
    scope: { entryIds: [...entryIds], startedAt: new Date(first) },
    workouts: [...new Set(onThem.flatMap((s) => theirs.get(s.workoutId ?? '') ?? []))],
  }
}
