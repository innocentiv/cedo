import {
  type Backup,
  type BackupSession,
  type BackupWorkout,
  ExerciseCreate,
  WorkoutPlanInput,
} from '@cedo/contract'
import type { ImportedExercise } from '../exercise/write.ts'
import type { ImportedLink } from '../media/write-links.ts'
import type { ImportedWorkout } from '../workout/write-imported.ts'
import { checked } from './checked.ts'
import { type ThereWorkout, sameExercise, sameWorkout } from './library-there.ts'
import type { There } from './there.ts'

/** What an import does with a backup's exercises and workouts. Pure, as all of `decide.ts` is. */

/** Where a workout of the file is, or will be: its days and entries by their keys. */
export interface Place {
  readonly id: string
  readonly isNew: boolean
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
}

/**
 * The exercises and workouts: where each the import needs is already, or is to be. One that was not
 * the person's own is written only for something else here to use — a session done on it, a plan.
 */
export function library(file: Backup, sessions: readonly BackupSession[], there: There): Library {
  const identities = new Map(file.exercises.map((e) => [e.key, sameExercise(e)]))
  const followed = new Set(sessions.map((s) => s.workout))
  const matched = file.workouts.map((workout) => ({
    workout,
    match: there.workouts.get(sameWorkout(workout, (e) => identities.get(e.exercise))),
  }))
  const toWrite = matched.filter(
    ({ workout, match }) => match === undefined && (workout.own || followed.has(workout.key)),
  )

  const used = new Set([
    ...toWrite.flatMap(({ workout }) =>
      workout.days.flatMap((d) => d.entries.map((e) => e.exercise)),
    ),
    ...sessions.flatMap((s) => s.sets.map((set) => set.exercise)),
  ])
  const exerciseIds = new Map<string, string>()
  const exercises: ImportedExercise[] = []
  const links: ImportedLink[] = []
  file.exercises.forEach(({ key, own, videos, ...described }, i) => {
    const match = there.exercises.get(sameExercise(described))
    if (match !== undefined) exerciseIds.set(key, match)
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

  const written = toWrite.map(({ workout }) => newWorkout(workout, exerciseIds))
  const places = new Map([
    ...matched.flatMap(({ workout, match }) =>
      match === undefined ? [] : [[workout.key, placeThere(workout, match)] as const],
    ),
    ...written.map(({ key, place }) => [key, place] as const),
  ])
  return { exercises, links, workouts: written.map((w) => w.workout), exerciseIds, places }
}

/** A workout already there, its days and entries found by where they are: the plans are the same. */
const placeThere = (workout: BackupWorkout, match: ThereWorkout): Place => ({
  id: match.id,
  isNew: false,
  days: new Map(
    workout.days.flatMap((day, d) => {
      const at = match.days[d]
      return at === undefined ? [] : [[day.key, at.id] as const]
    }),
  ),
  entries: new Map(
    workout.days.flatMap((day, d) =>
      day.entries.flatMap((entry, e) => {
        const at = match.days[d]?.entries[e]
        return at === undefined
          ? []
          : [[entry.key, { id: at.id, exerciseId: at.exerciseId }] as const]
      }),
    ),
  ),
})

function newWorkout(workout: BackupWorkout, exerciseIds: ReadonlyMap<string, string>) {
  const days = workout.days.map((day) => ({
    id: crypto.randomUUID(),
    name: day.name,
    entries: day.entries.map(({ key: _key, exercise, ...prescribed }) => ({
      id: crypto.randomUUID(),
      exerciseId: exerciseIds.get(exercise),
      ...prescribed,
    })),
  }))
  // One nobody has planned yet has no days, which a plan save would refuse.
  const plan =
    days.length === 0 ? [] : checked(WorkoutPlanInput, { days }, ['workouts', workout.key]).days
  const id = crypto.randomUUID()
  const place: Place = {
    id,
    isNew: true,
    days: new Map(workout.days.map((day, d) => [day.key, days[d]?.id ?? ''])),
    entries: new Map(
      workout.days.flatMap((day, d) =>
        day.entries.flatMap((entry, e) => {
          const at = plan[d]?.entries[e]
          return at?.id === undefined
            ? []
            : [[entry.key, { id: at.id, exerciseId: at.exerciseId }] as const]
        }),
      ),
    ),
  }
  return {
    key: workout.key,
    workout: { id, name: workout.name, notes: workout.notes, days: plan },
    place,
  }
}
