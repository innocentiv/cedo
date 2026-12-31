import {
  type Backup,
  type BackupContents,
  type BackupPerson,
  IMPORT_SETTINGS,
  type ImportSummary,
} from '@cedo/contract'
import type { ImportedStep, StepScope } from '../progression/service.ts'
import type { ImportedSession } from '../session/write-imported.ts'
import { type About, aboutThem } from './decide-person.ts'
import { fresh } from './fresh.ts'
import { type Library, library } from './decide-library.ts'
import { retakenBy, sessionOf, startOf, stepsOf } from './decide-sessions.ts'
import type { There } from './read-there.ts'

/**
 * What an import does, decided whole before anything is written (ADR-0036): pure, from the file and
 * what the account has. The preview says it and the import writes it, so neither can promise what
 * the other does not do. The table of what counts as there already is in the ADR.
 *
 * A file is somebody's, or was edited by hand, so nothing in it is trusted: `Backup` bounds every
 * value to what the database can hold, and no id is read from it. But it is not held to every rule a
 * write is held to today: a backup carries what the account had, some of it older than the rule, and
 * one cedo made must always be one cedo takes.
 */
export interface Decision extends Pick<Library, 'exercises' | 'links' | 'workouts'> {
  readonly summary: ImportSummary
  readonly sessions: readonly ImportedSession[]
  /** Kept as they were: on a workout they have no steps on. */
  readonly steps: readonly ImportedStep[]
  /** What is to be taken again: on a workout already there, its own steps stand between these. */
  readonly retake: StepScope | null
  readonly pins: { readonly exercise: readonly string[]; readonly workout: readonly string[] }
  readonly about: About
}

export function decide(file: Backup, contents: BackupContents, there: There): Decision {
  const person = contents === 'everything' ? file.person : null
  const followed = fresh(person?.sessions ?? [], new Set(there.sessions.keys()), startOf)
  const plans = library(file, followed, person?.favourites, there)
  const { exercises, links, exerciseIds, workouts, places } = plans

  const sessions = followed.map((s) => sessionOf(s, places, exerciseIds))
  const retaken = retakenBy(sessions, places)
  const sessionIds = new Map([
    ...there.sessions,
    ...sessions.map((s) => [startOf(s), s.id] as const),
  ])
  const pins = pinsOf(person, plans, there)
  const about = aboutThem(person, there)

  return {
    summary: {
      madeAt: file.madeAt,
      holds: file.person === null ? 'workouts' : 'everything',
      sessions: tally(sessions.length, person?.sessions.length),
      workouts: tally(workouts.length, places.size),
      exercises: tally(exercises.length, exerciseIds.size),
      ...saidOf(about, person),
      favourites: tally(pins.exercise.length + pins.workout.length, pins.all),
      retaken: [...retaken.workouts],
      beside: besideOf(workouts, there),
      leftOut: { ...file.leftOut, sets: person === null ? 0 : file.leftOut.sets },
    },
    exercises,
    links,
    workouts,
    sessions,
    steps: person === null ? [] : stepsOf(person, places, sessionIds),
    retake: retaken.scope,
    pins,
    about,
  }
}

/** What is added of all there is to have, and so what is there already. */
const tally = (added: number, all = 0) => ({ added, there: all - added })

/** What the preview says of what is kept about them. */
const saidOf = (about: About, person: BackupPerson | null) => ({
  weighIns: tally(about.weighIns.length, person?.weighIns.length),
  notes: {
    added: about.notes.length,
    there: (person?.notes.length ?? 0) - about.notes.length - about.noRoom,
    noRoom: about.noRoom,
  },
  settings: IMPORT_SETTINGS.filter((setting) => about.settings[setting] !== undefined),
})

/**
 * The favourites to pin, of all the file has that are here or are to be. Known by what they are: a
 * person may have two exercises alike, and pinning either was pinning it.
 */
function pinsOf(
  person: BackupPerson | null,
  { exerciseIds, places, known }: Library,
  { pinned }: There,
) {
  const { exercises, workouts } = person?.favourites ?? { exercises: [], workouts: [] }
  const isNew = (kind: 'exercise' | 'workout', key: string) =>
    !pinned[kind].has(known[kind].get(key) ?? '')
  const exerciseOf = (keys: readonly string[]) => [
    ...new Set(keys.flatMap((key) => exerciseIds.get(key) ?? [])),
  ]
  const workoutOf = (keys: readonly string[]) => [
    ...new Set(keys.flatMap((key) => places.get(key)?.id ?? [])),
  ]
  return {
    exercise: exerciseOf(exercises.filter((key) => isNew('exercise', key))),
    workout: workoutOf(workouts.filter((key) => isNew('workout', key))),
    all: exerciseOf(exercises).length + workoutOf(workouts).length,
  }
}

/** The names coming in beside a workout of the same name that is not the same. */
const besideOf = (workouts: Library['workouts'], there: There): string[] => [
  ...new Set(workouts.map((w) => w.name).filter((name) => there.workoutNames.has(name))),
]
