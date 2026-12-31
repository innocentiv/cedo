import {
  type Backup,
  type BackupPerson,
  type BackupSession,
  type BackupWorkout,
  ExerciseCreate,
} from '@cedo/contract'
import type { ImportedExercise } from '../exercise/write.ts'
import type { ImportedLink } from '../media/write-links.ts'
import type { ImportedWorkout } from '../workout/write-imported.ts'
import { checked } from './checked.ts'
import { type ThereWorkout, sameExercise, sameWorkout } from './read-library.ts'
import type { There } from './read-there.ts'

/** What an import does with a backup's exercises and workouts. Pure, as all of `decide.ts` is. */

/** Where a workout of the file is, or will be: its days and entries by their keys. */
export interface Place {
  readonly id: string
  readonly name: string
  readonly isNew: boolean
  /**
   * Whether its steps come as they were: on one the import writes, and on one already there that the
   * person has no steps on. Theirs otherwise stand between them, and are taken again.
   */
  readonly keepsSteps: boolean
  readonly days: ReadonlyMap<string, string>
  readonly entries: ReadonlyMap<string, { readonly id: string; readonly exerciseId: string }>
}

/** What is to be written, and where everything of the file's is, or will be, by its key. */
export interface Library {
  readonly exercises: readonly ImportedExercise[]
  readonly links: readonly ImportedLink[]
  readonly workouts: readonly ImportedWorkout[]
  readonly exerciseIds: ReadonlyMap<string, string>
  readonly places: ReadonlyMap<string, Place>
  /** What each of the file's is known by, by its key. */
  readonly known: {
    readonly exercise: ReadonlyMap<string, string>
    readonly workout: ReadonlyMap<string, string>
  }
}

const NO_FAVOURITES: BackupPerson['favourites'] = { exercises: [], workouts: [] }

/**
 * The exercises and workouts: where each the import needs is already, or is to be. One that was not
 * the person's own is written only for something they did: a session on it, a plan of it, a pin.
 */
export function library(
  file: Backup,
  sessions: readonly BackupSession[],
  pinned: BackupPerson['favourites'] | undefined,
  there: There,
): Library {
  const favourites = pinned ?? NO_FAVOURITES
  const exercise = new Map(file.exercises.map((e) => [e.key, sameExercise(e)]))
  const workout = new Map(
    file.workouts.map((w) => [w.key, sameWorkout(w, (entry) => exercise.get(entry.exercise))]),
  )
  const wanted = new Set([...sessions.map((s) => s.workout), ...favourites.workouts])
  const matchOf = ({ key }: BackupWorkout) => there.workouts.get(workout.get(key) ?? '')
  const toWrite = file.workouts.filter(
    (w) => matchOf(w) === undefined && (w.own || wanted.has(w.key)),
  )

  const used = new Set([
    ...toWrite.flatMap((w) => w.days.flatMap((d) => d.entries.map((e) => e.exercise))),
    ...sessions.flatMap((s) => s.sets.map((set) => set.exercise)),
    ...favourites.exercises,
  ])
  const { exercises, links, exerciseIds } = exercisesOf(file, used, there)
  const written = toWrite.map((w) => newWorkout(w, exerciseIds))
  const places = new Map([
    ...file.workouts.flatMap((w) => {
      const match = matchOf(w)
      return match === undefined ? [] : [[w.key, placeThere(w, match, there.stepped)] as const]
    }),
    ...written.map(({ key, place }) => [key, place] as const),
  ])
  return {
    exercises,
    links,
    workouts: written.map((w) => w.workout),
    exerciseIds,
    places,
    known: { exercise, workout },
  }
}

/** Where each exercise is, and those to be written: their own, and those something here uses. */
function exercisesOf(file: Backup, used: ReadonlySet<string>, there: There) {
  const exerciseIds = new Map<string, string>()
  const exercises: ImportedExercise[] = []
  const links: ImportedLink[] = []
  file.exercises.forEach(({ key, own, videos, ...described }, i) => {
    const match = there.exercises.get(sameExercise(described))
    if (match !== undefined) exerciseIds.set(key, match.id)
    if (match !== undefined || !(own || used.has(key))) return
    const id = crypto.randomUUID()
    const its = videos.map((video) => ({ id: crypto.randomUUID(), ...video }))
    const input = checked(ExerciseCreate, { ...described, mediaIds: its.map((l) => l.id) }, [
      'exercises',
      String(i),
    ])
    exerciseIds.set(key, id)
    exercises.push({ id, input })
    links.push(...its)
  })
  return { exercises, links, exerciseIds }
}

/** The id of an exercise something here uses, so one that is here or is to be written. */
export function exerciseOf(exerciseIds: ReadonlyMap<string, string>, key: string): string {
  const id = exerciseIds.get(key)
  if (id === undefined) throw new Error(`An import lost the exercise ${key}`)
  return id
}

/** A workout already there, its days and entries found by where they are: the plans are the same. */
function placeThere(
  workout: BackupWorkout,
  match: ThereWorkout,
  stepped: ReadonlySet<string>,
): Place {
  const days = workout.days.flatMap((day, d) => {
    const at = match.days[d]
    return at === undefined ? [] : [{ day, at }]
  })
  const entries = days.flatMap(({ day, at }) =>
    day.entries.flatMap((entry, e) => {
      const its = at.entries[e]
      return its === undefined ? [] : [{ key: entry.key, id: its.id, exerciseId: its.exerciseId }]
    }),
  )
  return {
    id: match.id,
    name: workout.name,
    isNew: false,
    keepsSteps: !entries.some((e) => stepped.has(e.id)),
    days: new Map(days.map(({ day, at }) => [day.key, at.id])),
    entries: new Map(entries.map((e) => [e.key, e])),
  }
}

/** One to be written, just as it was: a plan older than one of today's rules is still their plan. */
function newWorkout(workout: BackupWorkout, exerciseIds: ReadonlyMap<string, string>) {
  const { key, name, notes } = workout
  const id = crypto.randomUUID()
  const days = workout.days.map((day) => ({
    key: day.key,
    id: crypto.randomUUID(),
    name: day.name,
    entries: day.entries.map(({ key: entryKey, exercise, ...prescribed }) => ({
      key: entryKey,
      input: {
        id: crypto.randomUUID(),
        exerciseId: exerciseOf(exerciseIds, exercise),
        ...prescribed,
      },
    })),
  }))
  const place: Place = {
    id,
    name,
    isNew: true,
    keepsSteps: true,
    days: new Map(days.map((d) => [d.key, d.id])),
    entries: new Map(days.flatMap((d) => d.entries.map((e) => [e.key, e.input] as const))),
  }
  const written: ImportedWorkout = {
    id,
    name,
    notes,
    days: days.map((d) => ({ id: d.id, name: d.name, entries: d.entries.map((e) => e.input) })),
  }
  return { key, workout: written, place }
}
