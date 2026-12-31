import {
  BACKUP_VERSION,
  type Backup,
  type BackupContents,
  type BackupExercise,
  type BackupPerson,
  type BackupSession,
  type BackupStep,
  type BackupWorkout,
  type Exercise,
} from '@cedo/contract'
import type { Training } from '../coaching/training.ts'
import * as ExerciseService from '../exercise/service.ts'
import { type EveryStep, everyStep } from '../progression/service.ts'
import { type FinishedSession, finishedSessions } from '../session/finished.ts'
import { type KeptWorkout, keptWorkouts } from '../workout/kept.ts'
import { type AthleteFile, readAthleteFile } from './read-athlete-file.ts'

/**
 * A backup, made (ADR-0036): rows in, the contract's `Backup` out. What the person can no longer see
 * is not in it: everything is read through the visible relations, and whatever names something out of
 * reach is left out and counted, or says null.
 */

/** Keys local to the file for these ids: `x1`, `x2`, … Never the ids themselves. */
type Keys = ReadonlyMap<string, string>
const keyIn = (keys: Keys, id: string | null): string | null =>
  id === null ? null : (keys.get(id) ?? null)

interface FileKeys {
  readonly exercises: Keys
  readonly workouts: Keys
  readonly days: Keys
  readonly entries: Keys
  readonly sessions: Keys
}

interface Person {
  readonly athlete: AthleteFile
  readonly sessions: readonly FinishedSession[]
  readonly steps: EveryStep
}

async function readPerson(training: Training): Promise<Person> {
  const [athlete, sessions, steps] = await Promise.all([
    readAthleteFile(training),
    finishedSessions(training),
    everyStep(training),
  ])
  return { athlete, sessions, steps }
}

const present = (ids: readonly (string | null)[]): Set<string> =>
  new Set(ids.filter((id) => id !== null))

interface Held {
  readonly exercises: readonly Exercise[]
  readonly workouts: readonly KeptWorkout[]
  readonly person: Person | null
}

/** What the file holds. The person first: what they trained on says which shared things go in. */
async function readHeld(training: Training, contents: BackupContents): Promise<Held> {
  const { reader } = training
  const person = contents === 'everything' ? await readPerson(training) : null
  const pinned = person !== null
  const { sessions, steps } = person ?? { sessions: [], steps: [] }

  const workouts = await keptWorkouts(reader, {
    pinned,
    used: present([...sessions, ...steps].map((s) => s.workoutId)),
  })
  const used = [...entriesOf(workouts), ...sessions.flatMap((s) => s.sets)]
  const exercises = await ExerciseService.kept(reader, {
    pinned,
    used: present(used.map((u) => u.exerciseId)),
  })
  return { exercises, workouts, person }
}

const entriesOf = (workouts: readonly KeptWorkout[]) =>
  workouts.flatMap((w) => w.days).flatMap((d) => d.entries)

const keyed = (letter: string, things: readonly { readonly id: string }[]): Keys =>
  new Map(things.map(({ id }, i) => [id, `${letter}${String(i + 1)}`]))

function keysOf({ exercises, workouts, person }: Held): FileKeys {
  const exerciseKeys = keyed('x', exercises)
  return {
    exercises: exerciseKeys,
    workouts: keyed(
      'w',
      workouts.map((w) => w.row),
    ),
    days: keyed(
      'd',
      workouts.flatMap((w) => w.days),
    ),
    // An entry is its exercise: with that out of reach there is nothing to key, or to count toward.
    entries: keyed(
      'e',
      entriesOf(workouts).filter((e) => exerciseKeys.has(e.exerciseId)),
    ),
    sessions: keyed('s', person?.sessions ?? []),
  }
}

export async function makeBackup(training: Training, contents: BackupContents): Promise<Backup> {
  const held = await readHeld(training, contents)
  const { exercises, workouts, person } = held
  const keys = keysOf(held)
  const ownGroupId = training.reader.personalGroupId
  const done = (person?.sessions ?? []).flatMap((s) => s.sets)
  return {
    format: 'cedo-backup',
    version: BACKUP_VERSION,
    madeAt: new Date().toISOString(),
    leftOut: {
      photos: exercises.flatMap((e) => e.media).filter((m) => m.kind === 'image').length,
      sets: done.filter((s) => !keys.exercises.has(s.exerciseId)).length,
      planEntries: entriesOf(workouts).length - keys.entries.size,
    },
    exercises: exercises.flatMap((e) => exerciseOf(e, keys, ownGroupId)),
    workouts: workouts.flatMap((w) => workoutOf(w, keys, ownGroupId)),
    person:
      person === null
        ? null
        : {
            ...athleteOf(person.athlete, training),
            favourites: {
              exercises: pinnedKeys(exercises, keys.exercises),
              workouts: pinnedKeys(
                workouts.map((w) => ({ id: w.row.id, isFavourite: w.isFavourite })),
                keys.workouts,
              ),
            },
            sessions: person.sessions.flatMap((s) => sessionOf(s, keys)),
            steps: person.steps.flatMap((s) => stepOf(s, keys)),
          },
  }
}

const pinnedKeys = (
  listed: readonly { readonly id: string; readonly isFavourite: boolean }[],
  keys: Keys,
): string[] => listed.flatMap(({ id, isFavourite }) => (isFavourite ? (keys.get(id) ?? []) : []))

function exerciseOf(exercise: Exercise, keys: FileKeys, ownGroupId: string): BackupExercise[] {
  const key = keys.exercises.get(exercise.id)
  if (key === undefined) return []
  return [
    {
      key,
      own: exercise.ownerGroupId === ownGroupId,
      name: exercise.name,
      tracking: exercise.tracking,
      description: exercise.description,
      instructions: exercise.instructions,
      equipment: exercise.equipment,
      isUnilateral: exercise.isUnilateral,
      muscles: exercise.muscles,
      videos: exercise.media.flatMap((m) =>
        m.kind === 'video_link' ? [{ url: m.url, title: m.title }] : [],
      ),
    },
  ]
}

function workoutOf(
  { row, days }: KeptWorkout,
  keys: FileKeys,
  ownGroupId: string,
): BackupWorkout[] {
  const key = keys.workouts.get(row.id)
  if (key === undefined) return []
  return [
    {
      key,
      own: row.ownerGroupId === ownGroupId,
      name: row.name,
      notes: row.notes,
      days: days.flatMap((day) => {
        const dayKey = keys.days.get(day.id)
        return dayKey === undefined
          ? []
          : [
              {
                key: dayKey,
                name: day.name,
                entries: day.entries.flatMap((entry) => entryOf(entry, keys)),
              },
            ]
      }),
    },
  ]
}

type EntryRow = KeptWorkout['days'][number]['entries'][number]

function entryOf(entry: EntryRow, keys: FileKeys): BackupWorkout['days'][number]['entries'] {
  const key = keys.entries.get(entry.id)
  const exercise = keys.exercises.get(entry.exerciseId)
  if (key === undefined || exercise === undefined) return []
  return [
    {
      key,
      exercise,
      supersetGroup: entry.supersetGroup,
      restSeconds: entry.restSeconds,
      cue: entry.cue,
      progression: entry.progression,
      sets: entry.sets.map((set) => ({
        isWarmup: set.isWarmup,
        targetReps: set.targetReps,
        targetWeightG: set.targetWeightG,
        targetReserve: set.targetReserve,
        targetDurationS: set.targetDurationS,
        targetDistanceMm: set.targetDistanceMm,
      })),
    },
  ]
}

function sessionOf(session: FinishedSession, keys: FileKeys): BackupSession[] {
  const key = keys.sessions.get(session.id)
  if (key === undefined) return []
  return [
    {
      key,
      startedAt: session.startedAt.toISOString(),
      endedAt: session.endedAt.toISOString(),
      notes: session.notes,
      workout: keyIn(keys.workouts, session.workoutId),
      day: keyIn(keys.days, session.dayId),
      sets: session.sets.flatMap((set) => {
        const exercise = keys.exercises.get(set.exerciseId)
        return exercise === undefined
          ? []
          : [
              {
                exercise,
                entry: keyIn(keys.entries, set.entryId),
                isWarmup: set.isWarmup,
                weightG: set.weightG,
                reps: set.reps,
                reserve: set.reserve,
                durationS: set.durationS,
                distanceMm: set.distanceMm,
                loggedAt: set.loggedAt.toISOString(),
              },
            ]
      }),
    },
  ]
}

function stepOf(step: EveryStep[number], keys: FileKeys): BackupStep[] {
  const entry = keys.entries.get(step.entryId)
  const session = keyIn(keys.sessions, step.sessionId)
  // Of a session finished between the two reads: the next backup has both.
  if (entry === undefined || (step.sessionId !== null && session === null)) return []
  return [
    {
      entry,
      session,
      kind: step.kind,
      takenAt: step.takenAt.toISOString(),
      from: step.from,
      target: step.target,
      held: step.held,
      streak: step.streak,
      against: step.against,
    },
  ]
}

function athleteOf(
  { weighIns, notes, birthYear, equipment }: AthleteFile,
  { reader, athleteId }: Training,
): Omit<BackupPerson, 'favourites' | 'sessions' | 'steps'> {
  const byThem = (record: { readonly author: { readonly id: string } | null }): boolean =>
    record.author?.id === athleteId
  return {
    weightUnit: reader.weightUnit,
    birthYear,
    equipment,
    weighIns: weighIns.map((w) => ({ day: w.day, weightG: w.weightG, byThem: byThem(w) })),
    notes: notes.map((n) => ({
      text: n.text,
      writtenAt: n.writtenAt,
      editedAt: n.editedAt,
      byThem: byThem(n),
    })),
  }
}
