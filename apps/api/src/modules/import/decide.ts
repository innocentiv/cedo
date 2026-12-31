import {
  type Backup,
  type BackupContents,
  type BackupPerson,
  IMPORT_SETTINGS,
  type ImportSummary,
  type TrackingMode,
} from '@cedo/contract'
import type { ImportedStep, StepScope } from '../progression/service.ts'
import type { ImportedSession } from '../session/write-imported.ts'
import { type About, aboutThem } from './about.ts'
import { fresh } from './checked.ts'
import { type Library, library } from './library.ts'
import { scopeOf, sessionOf, startOf, stepsOf } from './sessions.ts'
import type { There } from './there.ts'

/**
 * What an import does, decided whole before anything is written (ADR-0036): pure, from the file and
 * what the account has. The preview says it and the import writes it, so neither can promise what
 * the other does not do. The table of what counts as there already is in the ADR.
 *
 * A file is somebody's, or was edited by hand: everything in it is held to what the API holds the
 * same thing to when it is sent one at a time.
 */
export interface Decision extends Pick<Library, 'exercises' | 'links' | 'workouts'> {
  readonly summary: ImportSummary
  /** How each exercise a new plan uses is measured. */
  readonly tracking: ReadonlyMap<string, TrackingMode>
  readonly sessions: readonly ImportedSession[]
  /** Those of a workout the import writes, kept as they were. */
  readonly steps: readonly ImportedStep[]
  /** What is to be taken again: on a workout already there, its own steps stand between these. */
  readonly retake: StepScope | null
  readonly pins: { readonly exercise: readonly string[]; readonly workout: readonly string[] }
  readonly about: About
}

export function decide(file: Backup, contents: BackupContents, there: There): Decision {
  const person = contents === 'everything' ? file.person : null
  const followed = fresh(person?.sessions ?? [], new Set(there.sessions.keys()), startOf)
  const plans = library(file, followed, there)
  const { exercises, links, exerciseIds, workouts, places } = plans

  const measured = new Map(file.exercises.map((e) => [e.key, e.tracking]))
  const sessions = followed.map((s) => sessionOf(s, places, exerciseIds, measured))
  const sessionIds = new Map([
    ...there.sessions,
    ...sessions.map((s) => [startOf(s), s.id] as const),
  ])
  const pinned = pinnedIn(person, plans)
  const pins = {
    exercise: pinned.exercise.filter((id) => !there.pinned.exercise.has(id)),
    workout: pinned.workout.filter((id) => !there.pinned.workout.has(id)),
  }
  const about = aboutThem(person, there)

  return {
    summary: {
      madeAt: file.madeAt,
      holds: file.person === null ? 'workouts' : 'everything',
      sessions: tally(sessions.length, person?.sessions.length),
      workouts: tally(workouts.length, places.size),
      exercises: tally(exercises.length, exerciseIds.size),
      ...saidOf(about, person),
      favourites: tally(
        pins.exercise.length + pins.workout.length,
        pinned.exercise.length + pinned.workout.length,
      ),
      beside: besideOf(workouts, there),
      leftOut: { ...file.leftOut, sets: person === null ? 0 : file.leftOut.sets },
    },
    exercises,
    links,
    workouts,
    tracking: new Map(
      file.exercises.flatMap((e) => {
        const id = exerciseIds.get(e.key)
        return id === undefined ? [] : [[id, e.tracking] as const]
      }),
    ),
    sessions,
    steps: person === null ? [] : stepsOf(person, places, sessionIds),
    retake: scopeOf(sessions, places),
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

/** The favourites that are here, or are to be: one of something left behind is dropped. */
function pinnedIn(
  person: BackupPerson | null,
  { exerciseIds, places }: Pick<Library, 'exerciseIds' | 'places'>,
) {
  const { exercises, workouts } = person?.favourites ?? { exercises: [], workouts: [] }
  return {
    exercise: [...new Set(exercises.flatMap((key) => exerciseIds.get(key) ?? []))],
    workout: [...new Set(workouts.flatMap((key) => places.get(key)?.id ?? []))],
  }
}

/** The names coming in beside a workout of the same name that is not the same. */
const besideOf = (workouts: Library['workouts'], there: There): string[] => [
  ...new Set(workouts.map((w) => w.name).filter((name) => there.workoutNames.has(name))),
]
