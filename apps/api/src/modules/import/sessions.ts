import {
  type BackupPerson,
  type BackupSession,
  LogSetInput,
  type TrackingMode,
  damaged,
  weightAllowed,
} from '@cedo/contract'
import { invalid } from '../../lib/error.ts'
import type { ImportedStep, StepScope } from '../progression/service.ts'
import type { ImportedSession } from '../session/write-imported.ts'
import { checked } from './checked.ts'
import type { Place } from './library.ts'

/** What an import does with a backup's sessions and steps. Pure, as all of `decide.ts` is. */

/** A person has one session at a time, so the instant it started says which it is. */
export const startOf = (session: { readonly startedAt: string | Date }): number =>
  new Date(session.startedAt).getTime()

/** A session as it is to be written: onto the workout, exercises and entries it finds here. */
export function sessionOf(
  session: BackupSession,
  places: ReadonlyMap<string, Place>,
  exerciseIds: ReadonlyMap<string, string>,
  tracking: ReadonlyMap<string, TrackingMode>,
): ImportedSession {
  const place = session.workout === null ? undefined : places.get(session.workout)
  return {
    id: crypto.randomUUID(),
    workoutId: place?.id ?? null,
    dayId: (session.day === null ? undefined : place?.days.get(session.day)) ?? null,
    startedAt: new Date(session.startedAt),
    endedAt: new Date(session.endedAt),
    notes: session.notes,
    sets: session.sets.map(({ exercise, entry, loggedAt, ...done }, i) => {
      const at = ['sessions', session.key, 'sets', String(i)]
      const mode = tracking.get(exercise)
      if (mode !== undefined && !weightAllowed(done.weightG, mode))
        throw invalid(damaged([...at, 'weightG'], 'Cannot be negative for this exercise'))
      // An entry of the workout it followed, or it counts as logged with none — as a read has it.
      const planned = entry === null ? undefined : place?.entries.get(entry)
      const exerciseId = planned?.exerciseId ?? exerciseIds.get(exercise)
      return {
        loggedAt,
        input: checked(
          LogSetInput,
          Object.assign(done, { exerciseId, entryId: planned?.id ?? null }),
          at,
        ),
      }
    }),
  }
}

/** The steps on workouts the import writes; those on a workout already there are taken again. */
export function stepsOf(
  { steps, sessions }: Pick<BackupPerson, 'steps' | 'sessions'>,
  places: ReadonlyMap<string, Place>,
  /** By when each started: those there already, and those being written. */
  sessionIds: ReadonlyMap<number, string>,
): ImportedStep[] {
  const written = new Map(
    [...places.values()].flatMap((p) => (p.isNew ? Array.from(p.entries) : [])),
  )
  const judged = new Map(sessions.map((s) => [s.key, s]))
  return steps.flatMap((step) => {
    const { kind, from, target, held, streak, against } = step
    const entryId = written.get(step.entry)?.id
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

/** The entries of workouts already there that the sessions trained, from the first of them. */
export function scopeOf(
  sessions: readonly ImportedSession[],
  places: ReadonlyMap<string, Place>,
): StepScope | null {
  const there = new Set([...places.values()].flatMap((p) => (p.isNew ? [] : [p.id])))
  const onThem = sessions.filter((s) => s.workoutId !== null && there.has(s.workoutId))
  const entryIds = new Set(onThem.flatMap((s) => s.sets.flatMap((set) => set.input.entryId ?? [])))
  if (entryIds.size === 0) return null
  const first = Math.min(...onThem.map((s) => startOf(s)))
  return { entryIds: [...entryIds], startedAt: new Date(first) }
}
